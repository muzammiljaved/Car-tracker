/** Lenient parsing of what people type into number boxes. */

/** "27,113" or " 27113 mi" -> 27113. Returns null if it isn't a whole number. */
export function parseWholeNumber(text: string): number | null {
  const cleaned = text.replace(/[,\s]|mi$/gi, '');
  if (!/^\d+$/.test(cleaned)) return null;
  return Number(cleaned);
}

/** "$1,234.50" -> 1234.5, "" -> null (not recorded). Returns NaN if unreadable. */
export function parseMoney(text: string): number | null {
  const cleaned = text.replace(/[$,\s]/g, '');
  if (cleaned === '') return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return Number.NaN;
  return Number(cleaned);
}
