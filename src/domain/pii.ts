/**
 * Removes personal details from text that came from an invoice photo, as a
 * second layer after telling the AI to ignore them. This file must not import
 * anything: it runs in the browser and in the serverless function.
 */

const RULES: [RegExp, string][] = [
  // VIN: 17 letters/digits (never I, O or Q) with at least one digit and one letter.
  [
    /\b(?=[A-HJ-NPR-Z0-9]*\d)(?=[A-HJ-NPR-Z0-9]*[A-HJ-NPR-Z])[A-HJ-NPR-Z0-9]{17}\b/gi,
    '[VIN removed]',
  ],
  // Email addresses.
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email removed]'],
  // US-style phone numbers. A separator is required, so 10-digit part numbers survive.
  [/(?:\+?1[\s.-])?(?:\(\d{3}\)\s?|\b\d{3}[\s.-])\d{3}[\s.-]\d{4}\b/g, '[phone removed]'],
  // Street addresses like "1234 Oak Hill Rd".
  [
    /\b\d{1,6}\s+(?:[A-Z][a-z]+\s+){1,3}(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Dr|Drive|Ln|Lane|Ct|Court|Way|Hwy|Highway|Pkwy|Parkway)\b\.?/g,
    '[address removed]',
  ],
];

export function scrubPii(text: string): string {
  return RULES.reduce(
    (result, [pattern, replacement]) => result.replace(pattern, replacement),
    text,
  );
}
