/**
 * Development-only self-check.
 * Verifies that every curated mystery case is still a genuine riddle under the trained model:
 * REJECTED with a score between 0.30 and 0.49, its intended cause is its most negative SHAP value,
 * and the Case 3 hypothesis that targets that cause flips the decision to APPROVED.
 * Also reports the headline fairness numbers so drift is visible in the console.
 */

import { Applicant } from '../types';
import { TrustScoreModel } from './trustScoreModel';
import { getRejectionCause, featureLabel } from '../explain/caseCause';
import { getHypothesisExperiments } from '../explain/counterfactual';
import { evaluateFairness } from '../fairness/metrics';

export function runModelSelfCheck(
  model: TrustScoreModel,
  curatedCases: Applicant[],
  trainSet: Applicant[],
  testSet: Applicant[]
): boolean {
  let ok = true;
  const rows: Array<Record<string, string | number>> = [];

  for (const c of curatedCases) {
    const pred = model.predict(c);
    const cause = getRejectionCause(c, model, trainSet);
    const gun = getHypothesisExperiments(c, model, cause?.featureKey ?? null).find(h => h.isTrueSmokingGun);

    const scoreOk = !pred.approved && pred.score >= 0.3 && pred.score <= 0.49;
    const causeOk = cause?.featureKey === c.primaryRejectionCause;
    const gunOk = !!gun && gun.flipped;

    console.assert(scoreOk, `[Bias Detective self-check] ${c.name} should be REJECTED with a score in 0.30-0.49, got ${pred.decision} ${pred.score}`);
    console.assert(causeOk, `[Bias Detective self-check] ${c.name}'s most negative SHAP factor should be ${featureLabel(c.primaryRejectionCause as string)}, got ${featureLabel(cause?.featureKey as string)}`);
    console.assert(gunOk, `[Bias Detective self-check] ${c.name}'s smoking-gun hypothesis should flip the decision to APPROVED`);
    if (!scoreOk || !causeOk || !gunOk) ok = false;

    rows.push({
      case: c.name,
      score: pred.score,
      decision: pred.decision,
      topNegativeShap: `${featureLabel(cause?.featureKey as string)} (${cause?.value.toFixed(3)})`,
      intended: featureLabel(c.primaryRejectionCause as string),
      smokingGunFlips: gunOk ? 'yes' : 'NO',
    });
  }

  const report = evaluateFairness(model, testSet);
  if (ok) {
    console.info('[Bias Detective self-check] All 5 curated riddles hold.');
  } else {
    console.warn('[Bias Detective self-check] One or more curated cases no longer behave as intended. See the assertions above.');
  }
  console.table(rows);
  console.info(
    `[Bias Detective self-check] Test set (${report.totalEvaluated}): Group A ${(report.groupAApprovalRate * 100).toFixed(1)}%, ` +
    `Group B ${(report.groupBApprovalRate * 100).toFixed(1)}%, disparate impact ${report.disparateImpact.toFixed(3)}, ` +
    `accuracy vs repaid ${(report.overallAccuracyRepaid * 100).toFixed(1)}%`
  );
  return ok;
}
