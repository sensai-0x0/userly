/**
 * Deterministic detectors for claims that need evidence. Tuned to catch quantities, quotations
 * and reported speech while leaving ordinary method wording alone (independent review N3).
 */

const PEOPLE = "(?:users?|participants?|people|customers?|developers?|analysts?|respondents?|admins?|interviewees?|teams?|companies|organisations?|organizations?)";
const NUMBER_WORDS = "(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|millions?|dozens?)";
const QUANTIFIERS = "(?:most|many|several|few|majority|minority|half|nearly all|almost all)";

const QUANTITY_PATTERNS: readonly RegExp[] = [
  new RegExp(`\\b${NUMBER_WORDS}\\b`, "i"),
  new RegExp(`\\b${NUMBER_WORDS}\\s+(?:of|in|out of)\\b`, "i"),
  new RegExp(`\\b${QUANTIFIERS}\\s+(?:of\\s+(?:the\\s+|our\\s+)?)?${PEOPLE}`, "i"),
  new RegExp(`\\bone\\s+(?:of\\s+(?:the\\s+|our\\s+)?)?${PEOPLE}`, "i"),
  new RegExp(`\\b(?:every|each)\\s+${PEOPLE}`, "i"),
  /\bpercent\b|\bper cent\b/i,
];

/** Participant identifiers such as P3 refer to (possibly invented) people. */
const PARTICIPANT_ID = /\bP\d{1,3}\b/;

/** Identifiers that contain digits but are not quantities: WCAG 2.2, ISO 27001, MV3, macOS 15.1, v2. */
const IDENTIFIERS = /\b[A-Za-z][A-Za-z]*[-\s]?v?\d+(?:\.\d+)+\b|\b[A-Z]{2,}[-\s]?\d+\b|\b[A-Za-z]+\d+[A-Za-z]*\b|\bv\d+\b/g;
const DIGIT_QUANTITY = /\d/;

const SPEAKERS = `(?:${PEOPLE}|someone|they|he|she|we|P\\d+|[A-Z][a-z]+)`;
const SAID = new RegExp(`\\b${SPEAKERS}\\s+(?:said|says)\\b`);
const REPORTED = new RegExp(
  `\\b${SPEAKERS}\\s+(?:told|tells|reported|mentioned|complained|stated|explained)\\s+(?:us|me|them|that|:)`,
  "i",
);

const QUOTED_SPANS = [/"([^"]+)"/g, /“([^”]+)”/g, /‘([^’]+)’/g, /(?:^|\s)'([^']+)'(?=[\s.,;:!?]|$)/g];
const MIN_QUOTE_WORDS = 3;

export function hasNumber(s: string): boolean {
  if (PARTICIPANT_ID.test(s)) return true;
  const withoutIds = s.replace(IDENTIFIERS, " ");
  return DIGIT_QUANTITY.test(withoutIds) || QUANTITY_PATTERNS.some((re) => re.test(withoutIds));
}

/** Quotations of three or more words, or a blockquote. Short quoted terms ('quiet cue') are not speech. */
export function hasQuote(s: string): boolean {
  if (/^\s*>/.test(s)) return true;
  return QUOTED_SPANS.some((re) =>
    [...s.matchAll(re)].some((m) => (m[1] ?? "").trim().split(/\s+/).length >= MIN_QUOTE_WORDS));
}

export const hasReportedSpeech = (s: string): boolean => SAID.test(s) || REPORTED.test(s);

const HTML_COMMENT = /<!--[\s\S]*?-->/g;
export const stripComments = (s: string): string => s.replace(HTML_COMMENT, "");
