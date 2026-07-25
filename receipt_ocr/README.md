# Gemini Receipt OCR

This small module sends a PNG or JPEG receipt to the Gemini Developer API and
returns only the transcribed text. It does not depend on the RAG ingestion,
embedding, or vector database code.

## Setup

1. Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Restrict the key to the Gemini API in Google Cloud or create it directly in
   AI Studio, where new keys are restricted by default.
3. Install the only required package:

   ```bash
   python -m pip install httpx
   ```

4. Store the key in the environment instead of source code:

   Bash:

   ```bash
   export GEMINI_API_KEY="your-api-key"
   ```

   Windows PowerShell:

   ```powershell
   $env:GEMINI_API_KEY = "your-api-key"
   ```

The default model is `gemini-3.5-flash-lite`. The `gemini-2.5-*` family still
appears in `ListModels` but returns `404 ... no longer available to new users`
on `generateContent` for keys without prior usage history, so pick a 3.x model.
To select another image-capable model available to your project:

```bash
export GEMINI_MODEL="your-model-name"
```

## Usage

```python
import asyncio

from receipt_ocr import extract_receipt_text


async def main() -> None:
    text = await extract_receipt_text("receipt.jpg")
    print(text)


asyncio.run(main())
```

Bytes are also accepted. The module detects whether the content is PNG or JPEG:

```python
text = await extract_receipt_text(receipt_bytes)
```

### Structured fields

`extract_receipt_fields()` returns the receipt broken into accounting fields
instead of one block of text, using Gemini's response schema so the shape is
guaranteed rather than merely requested in the prompt:

```python
from receipt_ocr import extract_receipt_fields

fields = await extract_receipt_fields("receipt.jpg")
fields["vendor_tin"]   # '0034521190'
fields["total"]        # 17250.0
fields["line_items"]   # [{'description': 'Cement 50kg', 'quantity': 50, ...}]
```

Every key in `RECEIPT_FIELDS_SCHEMA` is always present, set to `None` where the
model could not read a value. Missing values are expected — a handwritten
receipt yields little more than a number and a date.

The model is instructed not to do arithmetic, and none of its numbers should be
trusted to add up. Recompute subtotals, VAT and totals yourself; in this project
that happens in `receipt_processing.py`.

Errors from both functions inherit from `GeminiOcrError`, so an application can
handle all OCR failures in one place:

```python
from receipt_ocr import GeminiOcrError, extract_receipt_text

try:
    text = await extract_receipt_text("receipt.png")
except GeminiOcrError as error:
    print(f"OCR failed: {error}")
```

## Copy into another project

1. Copy the complete `receipt_ocr` folder into the other Python project's
   source directory.
2. Add `httpx` to that project's dependency file.
3. Set `GEMINI_API_KEY` in the environment where that project runs.
4. Import `extract_receipt_text` from `receipt_ocr` as shown above.

No files from `ingestion`, `generation`, or the rest of this RAG service are
required.

## Free-tier and privacy notes

- Gemini's free tier is limited to supported models and project-specific
  request/token quotas. View the current limits in Google AI Studio.
- A `429` response means the current quota was exhausted. Wait for the quota
  window to reset or use a paid tier.
- According to Google's Gemini API pricing terms, free-tier content may be used
  to improve Google products. Do not send receipts containing sensitive
  customer, card, or regulated data unless that data handling is acceptable.
- Never commit an API key or put it in browser/frontend code. This module is
  intended to run on a trusted backend.
