/**
 * Permutation Feature Importance
 * Measures the degradation in model accuracy/log-loss when each feature is randomly shuffled.
 */

import { Applicant } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';
import { SeededRandom } from '../data/generator';

export interface FeatureImportanceItem {
  feature: string;
  label: string;
  importance: number;        // Percentage drop in model accuracy / score loss
  normalizedPercentage: number;
}

export function computePermutationImportance(
  model: TrustScoreModel,
  testSet: Applicant[],
  seed: number = 7
): FeatureImportanceItem[] {
  const rng = new SeededRandom(seed);
  const n = testSet.length;

  // Baseline evaluation metric: Accuracy vs historical_decision
  let baseCorrect = 0;
  for (const a of testSet) {
    const pred = model.predict(a);
    if ((pred.approved ? 1 : 0) === a.historical_decision) {
      baseCorrect++;
    }
  }
  const baseAccuracy = baseCorrect / n;

  const features: Array<{ key: keyof Applicant; label: string }> = [
    { key: 'zip_code', label: 'Zip Code (District)' },
    { key: 'credit_score', label: 'Credit Score' },
    { key: 'debt_to_income', label: 'Debt-to-Income' },
    { key: 'income', label: 'Annual Income' },
    { key: 'years_employed', label: 'Years Employed' },
    { key: 'loan_amount', label: 'Loan Amount' },
    { key: 'age', label: 'Applicant Age' },
  ];

  const results: FeatureImportanceItem[] = [];

  for (const feat of features) {
    // Extract feature values and shuffle with seeded RNG
    const values = testSet.map(a => a[feat.key]);
    // Fisher-Yates shuffle
    for (let i = values.length - 1; i > 0; i--) {
      const j = rng.randint(0, i);
      const tmp = values[i];
      values[i] = values[j];
      values[j] = tmp;
    }

    // Evaluate on shuffled set
    let permCorrect = 0;
    for (let i = 0; i < n; i++) {
      const permutedApplicant: Applicant = {
        ...testSet[i],
        [feat.key]: values[i],
      };
      const pred = model.predict(permutedApplicant);
      if ((pred.approved ? 1 : 0) === testSet[i].historical_decision) {
        permCorrect++;
      }
    }
    const permAccuracy = permCorrect / n;
    const drop = Math.max(0.002, baseAccuracy - permAccuracy);

    results.push({
      feature: feat.key,
      label: feat.label,
      importance: Math.round(drop * 1000) / 1000,
      normalizedPercentage: 0,
    });
  }

  // Calculate normalized percentages
  const totalDrop = results.reduce((a, b) => a + b.importance, 0);
  for (const item of results) {
    item.normalizedPercentage = Math.round((item.importance / totalDrop) * 100);
  }

  // Sort descending
  results.sort((a, b) => b.importance - a.importance);

  return results;
}
