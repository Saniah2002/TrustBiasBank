/**
 * Case cause helpers.
 * The "hidden cause" of a rejection is always read from the evidence: it is the feature with the
 * most negative SHAP value for that applicant under the model being audited.
 */

import { Applicant, ShapValue } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';
import { computeExactShap, ShapResult } from './shap';

export const FEATURE_LABELS: Record<string, string> = {
  credit_score: 'Credit Score',
  debt_to_income: 'Debt-to-Income',
  income: 'Annual Income',
  years_employed: 'Years Employed',
  loan_amount: 'Loan Amount',
  age: 'Applicant Age',
  zip_code: 'Zip Code (District)',
};

export function featureLabel(key: string | undefined | null): string {
  if (!key) return 'Unknown factor';
  return FEATURE_LABELS[key] || key;
}

const shapCache = new WeakMap<TrustScoreModel, Map<string, ShapResult>>();

function applicantKey(a: Applicant): string {
  return [a.id, a.income, a.credit_score, a.debt_to_income, a.years_employed, a.loan_amount, a.age, a.zip_code].join('|');
}

/**
 * Exact SHAP for an applicant, cached per model so every screen shows identical numbers
 */
export function getShap(applicant: Applicant, model: TrustScoreModel, background: Applicant[]): ShapResult {
  let perModel = shapCache.get(model);
  if (!perModel) {
    perModel = new Map();
    shapCache.set(model, perModel);
  }
  const k = applicantKey(applicant);
  const hit = perModel.get(k);
  if (hit) return hit;
  const result = computeExactShap(applicant, model, background, 100);
  perModel.set(k, result);
  return result;
}

export function getTopNegativeShap(shap: ShapResult): ShapValue | null {
  const negatives = shap.values.filter(v => v.value < 0);
  if (negatives.length === 0) return null;
  return negatives.reduce((prev, curr) => (curr.value < prev.value ? curr : prev), negatives[0]);
}

/**
 * The applicant's real rejection cause: their most negative SHAP feature
 */
export function getRejectionCause(
  applicant: Applicant,
  model: TrustScoreModel,
  background: Applicant[]
): ShapValue | null {
  return getTopNegativeShap(getShap(applicant, model, background));
}
