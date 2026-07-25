export function money(value) {
  if (value === null || value === undefined) return "—";
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Timestamps come off the API as naive ISO strings that are always UTC,
// so pin the zone before letting the browser render them as local time.
export function asLocalDate(isoString) {
  if (!isoString) return null;
  const at = new Date(isoString.endsWith("Z") ? isoString : `${isoString}Z`);
  return Number.isNaN(at.getTime()) ? null : at;
}

export function whenLogged(isoString) {
  const at = asLocalDate(isoString);
  if (!at) return "";

  const minutes = Math.round((Date.now() - at.getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) {
    const hours = Math.round(minutes / 60);
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }
  const days = Math.round(minutes / 1440);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return at.toLocaleDateString();
}
