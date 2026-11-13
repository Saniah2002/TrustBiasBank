/**
 * LIME (Local Interpretable Model-agnostic Explanations), tabular version.
 * Each of the 7 features is an on/off "interpretable" switch: ON keeps the applicant's own value,
 * OFF swaps in the value of a random typical applicant. We sample 500 such perturbations, weight
 * them by how close they are to the real applicant (proximity kernel), and fit a weighted linear
 * surrogate. A negative weight means the applicant's OWN value of that feature pulls the score down.
 */

import { Applicant, LimeWeight } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';
import { SeededRandom } from '../data/generator';
import { featureLabel } from './caseCause';

export interface LimeResult {
  weights: LimeWeight[];      // all features, sorted by absolute weight
  topFeature: string;
  topNegativeFeature: string | null;
  r2Score: number;
  agreementWithShap: boolean;
  explanationText: string;
}

export function computeLime(
  applicant: Applicant,
  model: TrustScoreModel,
  numPerturbations: number = 500,
  seed: number = 7,
  shapTopNegative: string | null = null,
  background: Applicant[] = []
): LimeResult {
  const rng = new SeededRandom(seed);

  const featureKeys: Array<keyof Applicant> = [
    'income',
    'credit_score',
    'debt_to_income',
    'years_employed',
    'loan_amount',
    'age',
    'zip_code',
  ];
  const featureLabels = featureKeys.map(k => featureLabel(k as string));
  const pool = background.length > 0 ? background.slice(0, 200) : [applicant];

  const d = featureKeys.length;
  const X_samples: number[][] = [];
  const y_targets: number[] = [];
  const weights: number[] = [];

  // Kernel width (as in the reference LIME implementation): 0.75 * sqrt(d)
  const kernelWidth = Math.sqrt(d) * 0.75;

  for (let k = 0; k < numPerturbations; k++) {
    // Choose how many features to switch off (1..d), then which ones
    const z = new Array(d).fill(1);
    if (k > 0) {
      const numOff = rng.randint(1, d);
      const idx = Array.from({ length: d }, (_, i) => i);
      for (let i = d - 1; i > 0; i--) {
        const j = rng.randint(0, i);
        const t = idx[i];
        idx[i] = idx[j];
        idx[j] = t;
      }
      for (let i = 0; i < numOff; i++) z[idx[i]] = 0;
    }

    // Average the model over several donors so the switched-off features look "typical"
    const donorsPerSample = 8;
    let targetPred = 0;
    for (let r = 0; r < donorsPerSample; r++) {
      const donor = pool[rng.randint(0, pool.length - 1)];
      const pApplicant: Applicant = { ...applicant };
      for (let j = 0; j < d; j++) {
        if (z[j] === 0) {
          (pApplicant as any)[featureKeys[j]] = donor[featureKeys[j]];
        }
      }
      targetPred += model.predictRaw(pApplicant) / donorsPerSample;
    }
    const numOffNow = z.filter(v => v === 0).length;
    const dist = Math.sqrt(numOffNow);
    const weight = Math.exp(-(dist * dist) / (kernelWidth * kernelWidth));

    X_samples.push(z);
    y_targets.push(targetPred);
    weights.push(weight);
  }

  // Fit weighted ridge linear regression
  // min sum_k w_k * (y_k - (beta0 + beta^T x_k))^2 + lambda * ||beta||^2
  // Using weighted centered normal equations
  const sumW = weights.reduce((a, b) => a + b, 0);
  const meanX: number[] = new Array(d).fill(0);
  let meanY = 0;

  for (let k = 0; k < numPerturbations; k++) {
    const w = weights[k];
    meanY += w * y_targets[k];
    for (let j = 0; j < d; j++) {
      meanX[j] += w * X_samples[k][j];
    }
  }

  meanY /= sumW;
  for (let j = 0; j < d; j++) meanX[j] /= sumW;

  // Covariance matrix and cross-covariance vector
  const XtWX: number[][] = Array.from({ length: d }, () => new Array(d).fill(0));
  const XtWy: number[] = new Array(d).fill(0);
  const lambda = 0.01; // Ridge regularization

  for (let k = 0; k < numPerturbations; k++) {
    const w = weights[k];
    const dy = y_targets[k] - meanY;
    const dx = X_samples[k].map((val, idx) => val - meanX[idx]);

    for (let i = 0; i < d; i++) {
      XtWy[i] += w * dx[i] * dy;
      for (let j = 0; j < d; j++) {
        XtWX[i][j] += w * dx[i] * dx[j];
      }
    }
  }

  // Add ridge lambda to diagonal
  for (let i = 0; i < d; i++) {
    XtWX[i][i] += lambda * sumW;
  }

  // Solve XtWX * beta = XtWy via Gaussian elimination with partial pivoting
  const beta = solveLinearSystem(XtWX, XtWy);

  // Compute R2 of surrogate model
  let ssTot = 0;
  let ssRes = 0;
  for (let k = 0; k < numPerturbations; k++) {
    const w = weights[k];
    const dy = y_targets[k] - meanY;
    ssTot += w * dy * dy;

    let predSurrogate = meanY;
    for (let j = 0; j < d; j++) {
      predSurrogate += beta[j] * (X_samples[k][j] - meanX[j]);
    }
    const err = y_targets[k] - predSurrogate;
    ssRes += w * err * err;
  }
  const r2Score = Math.max(0, Math.min(0.99, 1 - (ssRes / (ssTot + 1e-9))));

  const limeWeights: LimeWeight[] = featureLabels.map((label, idx) => ({
    feature: featureKeys[idx],
    label,
    weight: Math.round(beta[idx] * 1000) / 1000,
    direction: beta[idx] >= 0 ? 'positive' : 'negative',
  }));

  // Sort by absolute importance
  limeWeights.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));

  const topNegative = limeWeights.find(w => w.direction === 'negative') || null;
  const limeKey = topNegative?.feature ?? null;
  const agreementWithShap = !!limeKey && limeKey === shapTopNegative;
  const firstName = applicant.name.split(' ')[0];

  let explanationText: string;
  if (!shapTopNegative || !limeKey) {
    explanationText = limeKey
      ? `LIME's strongest negative factor for ${firstName} is ${featureLabel(limeKey)}.`
      : `LIME found no factor pushing ${firstName} toward rejection.`;
  } else if (agreementWithShap) {
    explanationText = `SHAP and LIME agree: ${featureLabel(limeKey)} is the #1 reason pushing ${firstName} toward rejection.`;
  } else {
    explanationText = `SHAP and LIME disagree: SHAP points to ${featureLabel(shapTopNegative)}, LIME points to ${featureLabel(limeKey)}. ` +
      `LIME only measures how the score reacts to small nudges around ${firstName}'s own numbers, while SHAP compares ${firstName} with typical past applicants, so a feature can be a big gap from average (SHAP) yet have a gentle local slope (LIME).`;
  }

  return {
    weights: limeWeights,
    topFeature: limeWeights[0].label,
    topNegativeFeature: limeKey,
    r2Score: Math.round(r2Score * 100) / 100,
    agreementWithShap,
    explanationText,
  };
}

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M: number[][] = A.map((row, i) => [...row, b[i]]);

  for (let i = 0; i < n; i++) {
    // Pivot
    let maxRow = i;
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(M[k][i]) > Math.abs(M[maxRow][i])) {
        maxRow = k;
      }
    }
    const temp = M[i];
    M[i] = M[maxRow];
    M[maxRow] = temp;

    if (Math.abs(M[i][i]) < 1e-9) continue;

    for (let k = i + 1; k < n; k++) {
      const c = -M[k][i] / M[i][i];
      for (let j = i; j <= n; j++) {
        if (i === j) {
          M[k][j] = 0;
        } else {
          M[k][j] += c * M[i][j];
        }
      }
    }
  }

  const x: number[] = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = M[i][n];
    for (let j = i + 1; j < n; j++) {
      sum -= M[i][j] * x[j];
    }
    x[i] = M[i][i] !== 0 ? sum / M[i][i] : 0;
  }
  return x;
}
