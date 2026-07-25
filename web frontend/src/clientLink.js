export function clientPortalUrl(businessId) {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}?client=${businessId}`;
}

// navigator.clipboard only exists in a secure context, which rules out opening
// the app from a phone on the same wifi over plain http — exactly how these
// links get demonstrated. Falls back to the old execCommand path, and reports
// failure so the caller can show the link for copying by hand.
export async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Permission denied or blocked — try the legacy path below.
  }

  try {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.top = "-1000px";
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(field);
    return copied;
  } catch {
    return false;
  }
}
