/**
 * Data structures and core types for Bias Detective
 */

export type ZipCode = '60601' | '60602' | '60603' | '60604' | '60605' | '60606' | '60607' | '60608';
export type DemographicGroup = 'Group A' | 'Group B';
export type District = 'East District' | 'West District';

export interface Applicant {
  id: string;
  name: string;
  income: number;          // $20,000 - $150,000
  credit_score: number;    // 500 - 820
  debt_to_income: number;  // 0.05 - 0.60
  years_employed: number;  // 0 - 25
  loan_amount: number;     // $5,000 - $50,000
  age: number;             // 21 - 70
  zip_code: ZipCode;
  district: District;
  group: DemographicGroup;
  repaid: 0 | 1;           // True ground truth creditworthiness
  historical_decision: 0 | 1; // Biased historical officer decision
  isCase?: boolean;
  caseTag?: string;
  caseTitle?: string;
  caseRiddle?: string;
  mysteryHint?: string;
  primaryRejectionCause?: keyof Applicant;
}

export interface ModelPrediction {
  score: number;
  approved: boolean;
  decision: 'APPROVED' | 'REJECTED';
}

export interface ShapValue {
  feature: string;
  featureKey: keyof Applicant;
  label: string;
  formattedValue: string;
  value: number; // Contribution to log-odds or probability
}

export interface LimeWeight {
  feature: string;
  label: string;
  weight: number;
  direction: 'positive' | 'negative';
}

export interface FairnessReport {
  groupAApprovalRate: number;
  groupBApprovalRate: number;
  disparateImpact: number; // Group B rate / Group A rate (target >= 0.8)
  disparateImpactPassed: boolean;
  statisticalParityDiff: number; // Group B rate - Group A rate
  groupATPR: number; // True Positive Rate (Equal Opportunity)
  groupBTPR: number;
  equalOpportunityDiff: number; // TPR_B - TPR_A
  equalOpportunityPassed: boolean;
  groupAFPR: number;
  groupBFPR: number;
  groupAPrecision: number;
  groupBPrecision: number;
  overallAccuracy: number;
  overallAccuracyRepaid: number;
  totalEvaluated: number;
}

export interface MitigationMethod {
  id: 'original' | 'drop_zip' | 'reweighing' | 'threshold_adjustment';
  name: string;
  category: 'Baseline' | 'Pre-processing' | 'In-processing' | 'Post-processing';
  description: string;
  tradeoffNote: string;
}

export interface MitigationResult {
  methodId: MitigationMethod['id'];
  accuracy: number;
  disparateImpact: number;
  equalOpportunityDiff: number;
  subjectScore: number;      // Selected applicant's score under this model
  subjectApproved: boolean;  // Selected applicant's decision under this model
  groupAApprovalRate: number;
  groupBApprovalRate: number;
  groupATPR: number;
  groupBTPR: number;
}

export interface WatsonChatMessage {
  sender: 'watson' | 'user';
  text: string;
  timestamp: string;
}
