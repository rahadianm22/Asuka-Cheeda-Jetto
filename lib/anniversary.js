// Jetto's first debut anniversary (debut 12.12.2026). The surprise is live from 12 to 14 December 2026;
// add ?anniv=1 to any URL to preview it on other days.
export function isAnniversary() {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).get('anniv') === '1') return true;
  const d = new Date();
  return d.getFullYear() === 2026 && d.getMonth() === 11 && d.getDate() >= 12 && d.getDate() <= 14;
}
