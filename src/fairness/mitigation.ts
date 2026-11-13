/**
 * Bias Mitigation Engine
 * Implements 3 standard fairness interventions:
 * 1. Drop Zip Code (Fairness Through Unawareness)
 * 2. Reweighing (Pre-processing Sample Weights, Kamiran & Calders)
 * 3. Threshold Adjustment (Post-processing Equal Opportunity)
 *
 * Every number shown on screen is computed here from the same seed-7 data and models.
 */

import { Applicant, MitigationMethod, MitigationResult } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';
import { evaluateFairness } from './metrics';

export const MITIGATION_METHODS: MitigationMethod[] = [
  {
    id: 'original',
    name: 'Original Biased Model',
    category: 'Baseline',
    description: 'The standard TrustScore AI trained directly on historical decisions with zip code included.',
    tradeoffNote: '',
  },
  {
    id: 'drop_zip',
    name: '1. Remove Zip Code (Fairness through Unawareness)',
    category: 'Pre-processing',
    description: 'Completely eliminate zip code from model training so the AI cannot directly view location.',
    tradeoffNote: '',
  },
  {
    id: 'reweighing',
    name: '2. Reweighing (Pre-processing Weights)',
    category: 'Pre-processing',
    description: 'Reweight training samples using W = [P(Group) * P(Label)] / P(Group, Label) to balance historical bias before training.',
    tradeoffNote: '',
  },
  {
    id: 'threshold_adjustment',
    name: '3. Group Threshold Adjustment (Post-processing)',
    category: 'Post-processing',
    description: 'Keep the original model but calibrate decision cutoffs per group to equalize True Positive Rates (Equal Opportunity).',
    tradeoffNote: '',
  },
];

export function getMethodShortName(id: MitigationMethod['id']): string {
  switch (id) {
    case 'original': return 'Original Model';
    case 'drop_zip': return 'Drop Zip Code';
    case 'reweighing': return 'Reweighing';
    case 'threshold_adjustment': return 'Group Thresholds';
  }
}

/**
 * Calculates Kamiran & Calders Reweighing weights:
 * W(group, label) = [ P(group) * P(label) ] / P(group, label)
 */
export function calculateReweighingWeights(trainSet: Applicant[]): number[] {
  const n = trainSet.length;
  let countA = 0;
  let countB = 0;
  let count1 = 0;
  let count0 = 0;

  let countA1 = 0;
  let countA0 = 0;
  let countB1 = 0;
  let countB0 = 0;

  for (const a of trainSet) {
    const isA = a.group === 'Group A';
    const is1 = a.historical_decision === 1;

    if (isA) countA++; else countB++;
    if (is1) count1++; else count0++;

    if (isA && is1) countA1++;
    if (isA && !is1) countA0++;
    if (!isA && is1) countB1++;
    if (!isA && !is1) countB0++;
  }

  const pA = countA / n;
  const pB = countB / n;
  const p1 = count1 / n;
  const p0 = count0 / n;

  const wA1 = (pA * p1) / (countA1 / n || 1e-6);
  const wA0 = (pA * p0) / (countA0 / n || 1e-6);
  const wB1 = (pB * p1) / (countB1 / n || 1e-6);
  const wB0 = (pB * p0) / (countB0 / n || 1e-6);

  return trainSet.map(a => {
    const isA = a.group === 'Group A';
    const is1 = a.historical_decision === 1;
    if (isA) return is1 ? wA1 : wA0;
    return is1 ? wB1 : wB0;
  });
}

/**
 * Keeps Group A at the standard 0.50 cutoff and searches for the Group B cutoff that makes
 * the true positive rates (approval rate among applicants who really repaid) as equal as possible.
 */
export function findEqualOpportunityThresholds(
  model: TrustScoreModel,
  testSet: Applicant[]
): { 'Group A': number; 'Group B': number } {
  const thresholdA = 0.5;
  const repaidA = testSet.filter(a => a.group === 'Group A' && a.repaid === 1);
  const repaidB = testSet.filter(a => a.group === 'Group B' && a.repaid === 1);
  const scoresB = repaidB.map(a => model.predictProbability(a));
  const tprA = repaidA.filter(a => model.predictProbability(a) >= thresholdA).length / Math.max(1, repaidA.length);

  let best = thresholdA;
  let bestGap = Infinity;
  for (let t = 0.5; t >= 0.05 - 1e-9; t -= 0.01) {
    const tb = Math.round(t * 100) / 100;
    const tprB = scoresB.filter(s => s >= tb).length / Math.max(1, scoresB.length);
    const gap = Math.abs(tprB - tprA);
    // Prefer the highest cutoff that achieves the smallest gap
    if (gap < bestGap - 1e-9) {
      bestGap = gap;
      best = tb;
    }
  }
  return { 'Group A': thresholdA, 'Group B': best };
}

export interface MitigationModels {
  original: TrustScoreModel;
  drop_zip: TrustScoreModel;
  reweighing: TrustScoreModel;
  threshold_adjustment: TrustScoreModel;
}

export interface EvaluatedMitigations {
  results: Record<MitigationMethod['id'], MitigationResult>;
  models: MitigationModels;
  notes: Record<MitigationMethod['id'], string>;
}

let cachedModels: MitigationModels | null = null;

/**
 * Trains the mitigation models once (they do not depend on which applicant is being audited)
 */
export function getMitigationModels(
  trainSet: Applicant[],
  testSet: Applicant[],
  originalModel: TrustScoreModel
): MitigationModels {
  if (cachedModels && cachedModels.original === originalModel) return cachedModels;

  // 1. Drop Zip Code Model
  const dropZipModel = new TrustScoreModel(false);
  dropZipModel.train(trainSet, { includeZip: false });

  // 2. Reweighing Model
  const sampleWeights = calculateReweighingWeights(trainSet);
  const reweighedModel = new TrustScoreModel(true);
  reweighedModel.train(trainSet, { sampleWeights });

  // 3. Threshold Adjustment Model (original weights, per-group cutoffs found by search)
  const thresholdModel = new TrustScoreModel(true);
  thresholdModel.weights = originalModel.weights.map(row => [...row]);
  thresholdModel.bias1 = [...originalModel.bias1];
  thresholdModel.weights2 = [...originalModel.weights2];
  thresholdModel.bias2 = originalModel.bias2;
  thresholdModel.isTrained = true;
  thresholdModel.groupThresholds = findEqualOpportunityThresholds(originalModel, testSet);

  cachedModels = {
    original: originalModel,
    drop_zip: dropZipModel,
    reweighing: reweighedModel,
    threshold_adjustment: thresholdModel,
  };
  return cachedModels;
}

/**
 * Evaluates all 4 models on the same test cohort, plus the selected applicant's outcome under each
 */
export function trainAndEvaluateMitigations(
  trainSet: Applicant[],
  testSet: Applicant[],
  subject: Applicant,
  originalModel: TrustScoreModel
): EvaluatedMitigations {
  const models = getMitigationModels(trainSet, testSet, originalModel);

  const results: Record<MitigationMethod['id'], MitigationResult> = {
    original: formatResult('original', models.original, testSet, subject),
    drop_zip: formatResult('drop_zip', models.drop_zip, testSet, subject),
    reweighing: formatResult('reweighing', models.reweighing, testSet, subject),
    threshold_adjustment: formatResult('threshold_adjustment', models.threshold_adjustment, testSet, subject),
  };

  const notes = {} as Record<MitigationMethod['id'], string>;
  for (const m of MITIGATION_METHODS) {
    notes[m.id] = describeTradeoff(m.id, results[m.id], results.original, models[m.id]);
  }

  return { results, models, notes };
}

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const signedPts = (v: number) => `${v >= 0 ? '+' : '-'}${Math.abs(v * 100).toFixed(1)} pts`;

/**
 * Writes the trade-off note from the live numbers, honestly saying when a fix makes things worse
 */
export function describeTradeoff(
  id: MitigationMethod['id'],
  r: MitigationResult,
  base: MitigationResult,
  model: TrustScoreModel
): string {
  const passes = r.disparateImpact >= 0.8;
  if (id === 'original') {
    return `Accuracy ${pct(r.accuracy)} against real repayment, but disparate impact is ${r.disparateImpact.toFixed(2)}, which ${passes ? 'passes' : 'fails'} the 80% rule.`;
  }
  const diChange = r.disparateImpact - base.disparateImpact;
  const accChange = r.accuracy - base.accuracy;
  const diText = diChange >= 0.005
    ? `raises disparate impact from ${base.disparateImpact.toFixed(2)} to ${r.disparateImpact.toFixed(2)}`
    : diChange <= -0.005
    ? `makes disparate impact WORSE (${base.disparateImpact.toFixed(2)} to ${r.disparateImpact.toFixed(2)})`
    : `leaves disparate impact unchanged at ${r.disparateImpact.toFixed(2)}`;
  const verdict = passes ? 'passes the 80% rule' : 'still fails the 80% rule';
  const accText = Math.abs(accChange) < 0.0005
    ? 'accuracy is unchanged'
    : `accuracy ${accChange > 0 ? 'rises' : 'falls'} ${signedPts(accChange).replace(/^[+-]/, '')} to ${pct(r.accuracy)}`;
  let extra = '';
  if (id === 'threshold_adjustment') {
    extra = ` Cutoffs used: Group A ${model.groupThresholds['Group A'].toFixed(2)}, Group B ${model.groupThresholds['Group B'].toFixed(2)}.`;
  }
  if (id === 'drop_zip' && !passes) {
    extra = ' Other features that correlate with district still carry some of the bias.';
  }
  return `This ${diText} and ${verdict}; ${accText}.${extra}`;
}

function formatResult(
  methodId: MitigationMethod['id'],
  model: TrustScoreModel,
  testSet: Applicant[],
  subject: Applicant
): MitigationResult {
  const report = evaluateFairness(model, testSet);
  const subjectPred = model.predict(subject);

  return {
    methodId,
    accuracy: report.overallAccuracyRepaid,
    disparateImpact: report.disparateImpact,
    equalOpportunityDiff: report.equalOpportunityDiff,
    subjectScore: subjectPred.score,
    subjectApproved: subjectPred.approved,
    groupAApprovalRate: report.groupAApprovalRate,
    groupBApprovalRate: report.groupBApprovalRate,
    groupATPR: report.groupATPR,
    groupBTPR: report.groupBTPR,
  };
}
