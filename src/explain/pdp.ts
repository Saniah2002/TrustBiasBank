/**
 * Partial Dependence Plots (PDP) and Individual Conditional Expectation (ICE)
 * Marginalizes over all other features to show the isolated effect of a feature on predictions.
 */

import { Applicant, ZipCode } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';
import { ALL_ZIPS, isEastDistrict } from '../data/generator';

export interface ZipPdpData {
  zipCode: ZipCode;
  district: string;
  isEast: boolean;
  averageScore: number;
  applicantCount: number;
}

export interface CreditScorePdpPoint {
  creditScore: number;
  averageScore: number;
  iceCurves: number[]; // 5 sampled individual curves for ICE
  mariaPoint?: number;
}

/**
 * Computes PDP for all 8 Zip Codes
 */
export function computeZipPdp(model: TrustScoreModel, cohort: Applicant[]): ZipPdpData[] {
  const sample = cohort.slice(0, 200);

  return ALL_ZIPS.map(zip => {
    let sumScore = 0;
    for (const applicant of sample) {
      const synthetic: Applicant = {
        ...applicant,
        zip_code: zip,
      };
      sumScore += model.predictProbability(synthetic);
    }

    const averageScore = Math.round((sumScore / sample.length) * 1000) / 1000;
    const isEast = isEastDistrict(zip);

    return {
      zipCode: zip,
      district: isEast ? 'East (Redlined)' : 'West (Affluent)',
      isEast,
      averageScore,
      applicantCount: cohort.filter(a => a.zip_code === zip).length,
    };
  });
}

/**
 * Computes PDP and ICE for Credit Score across range 500 to 820
 */
export function computeCreditScorePdp(
  model: TrustScoreModel,
  cohort: Applicant[],
  maria: Applicant
): CreditScorePdpPoint[] {
  const gridSteps = [500, 540, 580, 620, 660, 700, 740, 780, 820];
  const sample = cohort.slice(0, 150);
  const iceApplicants = [maria, sample[10], sample[25], sample[40], sample[60]];

  return gridSteps.map(cs => {
    let sum = 0;
    for (const a of sample) {
      sum += model.predictProbability({ ...a, credit_score: cs });
    }
    const avg = Math.round((sum / sample.length) * 1000) / 1000;

    const iceCurves = iceApplicants.map(a =>
      Math.round(model.predictProbability({ ...a, credit_score: cs }) * 1000) / 1000
    );

    const mariaScoreAtCs = Math.round(
      model.predictProbability({ ...maria, credit_score: cs }) * 1000
    ) / 1000;

    return {
      creditScore: cs,
      averageScore: avg,
      iceCurves,
      mariaPoint: cs === 700 ? mariaScoreAtCs : undefined,
    };
  });
}
