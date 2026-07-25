/** Extract invite token from a pasted link, deep link, or raw token string. */
export function parseInviteToken(input: string): string | null {
  let trimmed = input.trim();
  if (!trimmed) return null;

  // Strip custom URL scheme e.g. accountingapp://invite?token=...
  trimmed = trimmed.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");

  // Remove leading invite path segments
  trimmed = trimmed.replace(/^\/?invite\/?/i, "");

  if (trimmed.includes("token=")) {
    const part = trimmed.split("token=").pop()?.split(/[?&#\s]/)[0];
    if (part && part.length >= 8) return part;
  }

  if (trimmed.includes("/invite/")) {
    const part = trimmed.split("/invite/").pop()?.split(/[?&#\s]/)[0];
    if (part && part.length >= 8) return part;
  }

  // Raw token only (UUID hex from backend)
  if (/^[a-f0-9]{32}$/i.test(trimmed)) {
    return trimmed.toLowerCase();
  }

  // Last path segment fallback
  if (trimmed.includes("/")) {
    const part = trimmed.split("/").pop()?.split(/[?&#\s]/)[0];
    if (part && /^[a-f0-9]{32}$/i.test(part)) return part.toLowerCase();
  }

  return trimmed.length >= 8 ? trimmed : null;
}
