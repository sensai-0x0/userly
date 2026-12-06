import { Z_SCORES } from "./rules";

export interface SurveySize {
  readonly population: number;
  readonly confidence: 0.9 | 0.95 | 0.99;
  readonly margin: number;
  readonly z: number;
  readonly p: 0.5;
  readonly n0: number;
  readonly n: number;
}

/** Cochran sample size with finite-population correction; p = 0.5. Inputs must come from the user. */
export function surveySampleSize(population: number, confidence: 0.9 | 0.95 | 0.99, margin: number): SurveySize {
  const z = Z_SCORES[confidence];
  const p = 0.5;
  const n0 = (z * z * p * (1 - p)) / (margin * margin);
  const n = Math.min(population, Math.ceil(n0 / (1 + (n0 - 1) / population)));
  return { population, confidence, margin, z, p, n0: Math.round(n0 * 100) / 100, n };
}
