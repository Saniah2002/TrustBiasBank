/**
 * Proxy detector: measures how strongly the zip-code district stands in for demographic group.
 */

import { Applicant } from '../types';
import { isEastDistrict } from '../data/generator';

export interface ProxyStats {
  eastTotal: number;
  westTotal: number;
  eastGroupBShare: number; // share of East District applicants who are Group B
  eastGroupAShare: number;
  westGroupAShare: number; // share of West District applicants who are Group A
  westGroupBShare: number;
  groupBInEastShare: number; // share of Group B applicants living in the East District
  groupAInWestShare: number;
  zipPredictsGroupAccuracy: number; // accuracy of "East => Group B, West => Group A"
  totalEvaluated: number;
}

export function computeProxyStats(cohort: Applicant[]): ProxyStats {
  let eastA = 0;
  let eastB = 0;
  let westA = 0;
  let westB = 0;

  for (const a of cohort) {
    const east = isEastDistrict(a.zip_code);
    const isB = a.group === 'Group B';
    if (east && isB) eastB++;
    else if (east) eastA++;
    else if (isB) westB++;
    else westA++;
  }

  const eastTotal = eastA + eastB;
  const westTotal = westA + westB;
  const n = cohort.length || 1;
  const div = (x: number, y: number) => (y > 0 ? x / y : 0);

  return {
    eastTotal,
    westTotal,
    eastGroupBShare: div(eastB, eastTotal),
    eastGroupAShare: div(eastA, eastTotal),
    westGroupAShare: div(westA, westTotal),
    westGroupBShare: div(westB, westTotal),
    groupBInEastShare: div(eastB, eastB + westB),
    groupAInWestShare: div(westA, westA + eastA),
    zipPredictsGroupAccuracy: (eastB + westA) / n,
    totalEvaluated: cohort.length,
  };
}
