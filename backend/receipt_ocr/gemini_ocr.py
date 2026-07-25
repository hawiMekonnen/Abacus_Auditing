"""Portable receipt OCR backed by the Gemini Developer API."""

from __future__ import annotations

import base64
import json
import os
from pathlib import Path
from typing import Any
from urllib.parse import quote

import httpx


DEFAULT_MODEL = "gemini-3.5-flash-lite"
DEFAULT_PROMPT = """Transcribe every visible character from this receipt.
Preserve the reading order, line breaks, item names, quantities, prices, dates,
totals, and currency symbols. Do not summarize, interpret, correct, or add
commentary. Return only the raw transcribed text."""

FIELDS_PROMPT = """You are reading an Ethiopian business receipt or invoice. It may be a
printed VAT invoice, a cash register slip, or a handwritten receipt book page, and it may
be written in Amharic, English, or both.

Extract the fields defined by the response schema.

Rules:
- Copy values exactly as printed. Never invent, correct, or complete a value you cannot
  see. Use null for anything genuinely absent.
- Do not perform arithmetic. Report subtotal, VAT and total only if each one is printed
  on the document. If only a single grand total is printed, put it in `total` and leave
  `subtotal` and `vat_amount` null.
- `receipt_date_raw` is the date string exactly as written, e.g. "05/09/2004".
- `date_calendar` is EC when the date is Ethiopian (usually alongside Amharic text, or a
  year roughly 7-8 behind the Gregorian year, or a 13th month), GC when it is Gregorian,
  and unknown when you genuinely cannot tell.
- `vendor_name` is the Latin-script trading name, `vendor_name_local` the Amharic one.
- `vendor_tin` is the TIN of the business that ISSUED the receipt.
- `line_items` covers only itemised goods or services rows. Skip subtotal, VAT, discount
  and total rows. A handwritten receipt with no itemised rows gets an empty list.
- `confidence` is about legibility only, not about whether the figures make sense.
  Use low if handwriting, blur, glare, a crease or a cut-off edge forced you to
  guess even one character. Use high only when every figure is crisply legible.
- `raw_text` is the full verbatim transcription, preserving line breaks."""

_LINE_ITEM_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "description": {"type": "STRING", "nullable": True},
        "quantity": {"type": "NUMBER", "nullable": True},
        "unit_price": {"type": "NUMBER", "nullable": True},
        "line_total": {"type": "NUMBER", "nullable": True},
    },
    "required": ["description", "quantity", "unit_price", "line_total"],
}

RECEIPT_FIELDS_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "vendor_name": {"type": "STRING", "nullable": True},
        "vendor_name_local": {"type": "STRING", "nullable": True},
        "vendor_tin": {"type": "STRING", "nullable": True},
        "receipt_number": {"type": "STRING", "nullable": True},
        "fs_number": {"type": "STRING", "nullable": True},
        "receipt_date_raw": {"type": "STRING", "nullable": True},
        "date_calendar": {"type": "STRING", "enum": ["EC", "GC", "unknown"]},
        "currency": {"type": "STRING", "nullable": True},
        "line_items": {"type": "ARRAY", "items": _LINE_ITEM_SCHEMA},
        "subtotal": {"type": "NUMBER", "nullable": True},
        "vat_rate": {"type": "NUMBER", "nullable": True},
        "vat_amount": {"type": "NUMBER", "nullable": True},
        "withholding_amount": {"type": "NUMBER", "nullable": True},
        "total": {"type": "NUMBER", "nullable": True},
        "document_type": {
            "type": "STRING",
            "enum": ["vat_invoice", "cash_receipt", "handwritten"],
        },
        "payer_or_payee": {"type": "STRING", "nullable": True},
        "confidence": {"type": "STRING", "enum": ["high", "low"]},
        "raw_text": {"type": "STRING", "nullable": True},
    },
    "required": [
        "vendor_name",
        "vendor_name_local",
        "vendor_tin",
        "receipt_number",
        "fs_number",
        "receipt_date_raw",
        "date_calendar",
        "currency",
        "line_items",
        "subtotal",
        "vat_rate",
        "vat_amount",
        "withholding_amount",
        "total",
        "document_type",
        "payer_or_payee",
        "confidence",
        "raw_text",
    ],
}


class GeminiOcrError(RuntimeError):
    """Base exception for Gemini receipt OCR failures."""


class GeminiOcrConfigError(GeminiOcrError):
    """Raised when required Gemini configuration is missing."""


class GeminiOcrInputError(GeminiOcrError):
    """Raised when the supplied image is empty or unsupported."""


class GeminiOcrApiError(GeminiOcrError):
    """Raised when Gemini rejects or cannot process a request."""


class GeminiOcrResponseError(GeminiOcrError):
    """Raised when Gemini returns no usable transcription."""


def _detect_mime_type(image_data: bytes) -> str:
    if image_data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if image_data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    raise GeminiOcrInputError("Only PNG and JPEG receipt images are supported.")


def _load_image(
    image: bytes | bytearray | str | Path,
    mime_type: str | None,
) -> tuple[bytes, str]:
    if isinstance(image, (str, Path)):
        path = Path(image)
        try:
            image_data = path.read_bytes()
        except OSError as exc:
            raise GeminiOcrInputError(
                f"Could not read receipt image '{path}': {exc}"
            ) from exc
    elif isinstance(image, (bytes, bytearray)):
        image_data = bytes(image)
    else:
        raise GeminiOcrInputError(
            "image must be PNG/JPEG bytes or a filesystem path."
        )

    if not image_data:
        raise GeminiOcrInputError("Receipt image is empty.")

    detected_type = _detect_mime_type(image_data)
    if mime_type is not None:
        normalized_type = mime_type.lower().strip()
        if normalized_type == "image/jpg":
            normalized_type = "image/jpeg"
        if normalized_type not in {"image/png", "image/jpeg"}:
            raise GeminiOcrInputError(
                "mime_type must be 'image/png' or 'image/jpeg'."
            )
        if normalized_type != detected_type:
            raise GeminiOcrInputError(
                f"Declared MIME type {normalized_type!r} does not match "
                f"detected type {detected_type!r}."
            )

    return image_data, detected_type


def _api_error_message(response: httpx.Response) -> str:
    try:
        body = response.json()
        message = body.get("error", {}).get("message")
        if message:
            return str(message)
    except (ValueError, AttributeError):
        pass
    return response.text.strip() or response.reason_phrase


def _extract_text(response_body: dict[str, Any]) -> str:
    try:
        parts = response_body["candidates"][0]["content"]["parts"]
    except (KeyError, IndexError, TypeError) as exc:
        raise GeminiOcrResponseError(
            "Gemini returned an unexpected response without OCR text."
        ) from exc

    text = "\n".join(
        str(part["text"]).strip()
        for part in parts
        if isinstance(part, dict) and part.get("text")
    ).strip()
    if not text:
        raise GeminiOcrResponseError(
            "Gemini returned an empty receipt transcription."
        )
    return text


async def _generate(
    image: bytes | bytearray | str | Path,
    prompt: str,
    *,
    mime_type: str | None,
    api_key: str | None,
    model: str | None,
    timeout: float,
    client: httpx.AsyncClient | None,
    generation_config: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Send one image + prompt to Gemini and return the decoded response body."""

    resolved_key = api_key or os.getenv("GEMINI_API_KEY")
    if not resolved_key:
        raise GeminiOcrConfigError(
            "GEMINI_API_KEY is not set. Create a key in Google AI Studio and "
            "store it in this environment variable."
        )

    resolved_model = model or os.getenv("GEMINI_MODEL") or DEFAULT_MODEL
    image_data, detected_type = _load_image(image, mime_type)
    image_b64 = base64.b64encode(image_data).decode("ascii")

    endpoint = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{quote(resolved_model, safe='-._')}:generateContent"
    )
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt},
                    {
                        "inline_data": {
                            "mime_type": detected_type,
                            "data": image_b64,
                        }
                    },
                ]
            }
        ],
        "generationConfig": {"temperature": 0, **(generation_config or {})},
    }
    headers = {
        "x-goog-api-key": resolved_key,
        "Content-Type": "application/json",
    }

    owns_client = client is None
    http_client = client or httpx.AsyncClient(timeout=timeout)
    try:
        response = await http_client.post(endpoint, headers=headers, json=payload)
        if response.is_error:
            message = _api_error_message(response)
            if response.status_code == 429:
                message = f"Gemini free-tier quota exceeded: {message}"
            raise GeminiOcrApiError(
                f"Gemini OCR request failed ({response.status_code}): {message}"
            )
        try:
            return response.json()
        except ValueError as exc:
            raise GeminiOcrResponseError(
                "Gemini returned a response that was not valid JSON."
            ) from exc
    except httpx.RequestError as exc:
        raise GeminiOcrApiError(f"Could not reach the Gemini API: {exc}") from exc
    finally:
        if owns_client:
            await http_client.aclose()


async def extract_receipt_text(
    image: bytes | bytearray | str | Path,
    *,
    mime_type: str | None = None,
    api_key: str | None = None,
    model: str | None = None,
    prompt: str = DEFAULT_PROMPT,
    timeout: float = 120.0,
    client: httpx.AsyncClient | None = None,
) -> str:
    """Extract raw text from a PNG or JPEG receipt.

    Configuration is read from ``GEMINI_API_KEY`` and ``GEMINI_MODEL`` when
    explicit values are not supplied. Supplying an ``httpx.AsyncClient`` is
    useful when an application wants to reuse connections.
    """

    response_body = await _generate(
        image,
        prompt,
        mime_type=mime_type,
        api_key=api_key,
        model=model,
        timeout=timeout,
        client=client,
    )
    return _extract_text(response_body)


async def extract_receipt_fields(
    image: bytes | bytearray | str | Path,
    *,
    mime_type: str | None = None,
    api_key: str | None = None,
    model: str | None = None,
    prompt: str = FIELDS_PROMPT,
    timeout: float = 120.0,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """Extract structured accounting fields from a PNG or JPEG receipt.

    Uses Gemini's response schema so the returned shape is guaranteed rather
    than merely requested in the prompt. Every key in ``RECEIPT_FIELDS_SCHEMA``
    is present in the result, with ``None`` for anything the model could not
    read. No arithmetic is performed or trusted here — see
    ``receipt_processing.validate_receipt`` for that.
    """

    response_body = await _generate(
        image,
        prompt,
        mime_type=mime_type,
        api_key=api_key,
        model=model,
        timeout=timeout,
        client=client,
        generation_config={
            "responseMimeType": "application/json",
            "responseSchema": RECEIPT_FIELDS_SCHEMA,
        },
    )

    raw_json = _extract_text(response_body)
    try:
        fields = json.loads(raw_json)
    except ValueError as exc:
        raise GeminiOcrResponseError(
            "Gemini returned receipt fields that were not valid JSON."
        ) from exc

    if not isinstance(fields, dict):
        raise GeminiOcrResponseError(
            "Gemini returned receipt fields that were not a JSON object."
        )

    for key in RECEIPT_FIELDS_SCHEMA["properties"]:
        fields.setdefault(key, None)
    if not isinstance(fields.get("line_items"), list):
        fields["line_items"] = []

    return fields
