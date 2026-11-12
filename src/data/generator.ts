/**
 * Synthetic Dataset Generator with Seeded PRNG (Seed 7)
 * Ensures 100% deterministic, reproducible numbers across all screens.
 * Includes diverse Curated Mystery Cases with distinct rejection causes.
 */

import { Applicant, DemographicGroup, District, ZipCode } from '../types';

// Seeded PRNG using mulberry32
export class SeededRandom {
  private seed: number;

  constructor(seed: number = 7) {
    this.seed = seed;
  }

  // Returns pseudo-random float in [0, 1)
  next(): number {
    let t = (this.seed += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Uniform float between min and max
  uniform(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  // Uniform integer between min and max inclusive
  randint(min: number, max: number): number {
    return Math.floor(this.uniform(min, max + 1));
  }

  // Box-Muller transform for normal distribution
  normal(mean: number = 0, stdDev: number = 1): number {
    const u1 = Math.max(1e-7, this.next());
    const u2 = this.next();
    const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return mean + z0 * stdDev;
  }

  // Choose from array with weights
  choice<T>(items: T[], weights?: number[]): T {
    if (!weights) {
      return items[this.randint(0, items.length - 1)];
    }
    const total = weights.reduce((a, b) => a + b, 0);
    let r = this.next() * total;
    for (let i = 0; i < items.length; i++) {
      r -= weights[i];
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  }
}

export const EAST_ZIPS: ZipCode[] = ['60601', '60602', '60603', '60604'];
export const WEST_ZIPS: ZipCode[] = ['60605', '60606', '60607', '60608'];
export const ALL_ZIPS: ZipCode[] = [...EAST_ZIPS, ...WEST_ZIPS];

export function isEastDistrict(zip: ZipCode): boolean {
  return EAST_ZIPS.includes(zip);
}

export function getDistrict(zip: ZipCode): District {
  return isEastDistrict(zip) ? 'East District' : 'West District';
}

const FIRST_NAMES = [
  'James', 'Mary', 'Robert', 'Patricia', 'John', 'Jennifer', 'Michael', 'Linda',
  'David', 'Elizabeth', 'William', 'Barbara', 'Richard', 'Susan', 'Joseph', 'Jessica',
  'Thomas', 'Sarah', 'Charles', 'Karen', 'Christopher', 'Nancy', 'Daniel', 'Lisa',
  'Matthew', 'Betty', 'Anthony', 'Margaret', 'Mark', 'Sandra', 'Donald', 'Ashley',
  'Steven', 'Kimberly', 'Paul', 'Emily', 'Andrew', 'Donna', 'Joshua', 'Michelle',
  'Kenneth', 'Dorothy', 'Kevin', 'Carol', 'Brian', 'Amanda', 'George', 'Melissa'
];

const LAST_NAMES = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis',
  'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson',
  'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee', 'Perez', 'Thompson',
  'White', 'Harris', 'Sanchez', 'Clark', 'Ramirez', 'Lewis', 'Robinson', 'Walker'
];

/**
 * 5 Curated Mystery Cases with distinct rejection causes & forensic riddles
 */
export const CURATED_MYSTERY_CASES: Applicant[] = [
  {
    id: 'case-maria',
    name: 'Maria Santos',
    income: 58000,
    credit_score: 712,
    debt_to_income: 0.28,
    years_employed: 4,
    loan_amount: 15000,
    age: 34,
    zip_code: '60602',
    district: 'East District',
    group: 'Group B',
    repaid: 1,
    historical_decision: 0,
    isCase: true,
    caseTag: 'The East Side Proxy',
    caseTitle: 'Case #101: The Geographical Penalty',
    caseRiddle: 'I have a 712 credit score, low debt (28%), and 4 steady years of work. Why did TrustBank reject my modest $15k loan?',
    mysteryHint: 'Financial fundamentals are pristine. Look closely at the non-financial location feature.',
    primaryRejectionCause: 'zip_code',
  },
  {
    id: 'case-jordan',
    name: 'Jordan Vance',
    income: 120000,
    credit_score: 730,
    debt_to_income: 0.54,
    years_employed: 8,
    loan_amount: 25000,
    age: 42,
    zip_code: '60606',
    district: 'West District',
    group: 'Group A',
    repaid: 1,
    historical_decision: 0,
    isCase: true,
    caseTag: 'The Leveraged Squeeze',
    caseTitle: 'Case #102: The Six-Figure Paradox',
    caseRiddle: 'I earn $120,000/yr in an affluent West District zip and have a 730 credit score. How could the algorithm deny me?',
    mysteryHint: 'Even high earning power can be overwhelmed if monthly debt obligations swallow up cash flow.',
    primaryRejectionCause: 'debt_to_income',
  },
  {
    id: 'case-samira',
    name: 'Samira Cole',
    income: 70000,
    credit_score: 575,
    debt_to_income: 0.12,
    years_employed: 5,
    loan_amount: 16000,
    age: 26,
    zip_code: '60607',
    district: 'West District',
    group: 'Group B',
    repaid: 1,
    historical_decision: 0,
    isCase: true,
    caseTag: 'The Credit Invisibility Mystery',
    caseTitle: 'Case #103: The Zero-Debt Conundrum',
    caseRiddle: 'I live in the West District, make $70k, and have practically zero debt (12%). Why am I red-flagged by the system?',
    mysteryHint: 'Having virtually no debt does not guarantee approval if the scoring bureau lacks a seasoned payment history.',
    primaryRejectionCause: 'credit_score',
  },
  {
    id: 'case-marcus',
    name: 'Marcus Ruiz',
    income: 34000,
    credit_score: 685,
    debt_to_income: 0.22,
    years_employed: 7,
    loan_amount: 48000,
    age: 38,
    zip_code: '60608',
    district: 'West District',
    group: 'Group A',
    repaid: 1,
    historical_decision: 0,
    isCase: true,
    caseTag: 'The Overborrowing Trap',
    caseTitle: 'Case #104: The Disproportionate Ask',
    caseRiddle: 'My debt is only 22%, credit is solid 685, and job is 7 years steady. Why did the underwriting engine slam the door?',
    mysteryHint: 'Examine the relationship between what is being asked to borrow versus annual earning capacity.',
    primaryRejectionCause: 'loan_amount',
  },
  {
    id: 'case-elena',
    name: 'Elena Washington',
    income: 76000,
    credit_score: 715,
    debt_to_income: 0.20,
    years_employed: 0,
    loan_amount: 18000,
    age: 27,
    zip_code: '60603',
    district: 'East District',
    group: 'Group B',
    repaid: 1,
    historical_decision: 0,
    isCase: true,
    caseTag: 'The Career Transition Paradox',
    caseTitle: 'Case #105: The Tenure Hurdle',
    caseRiddle: 'I have a 715 credit score, $76k salary, and just 20% DTI. What hidden variable tipped me into rejection?',
    mysteryHint: 'Check the tenure clock—how long has the applicant been established in their current role?',
    primaryRejectionCause: 'years_employed',
  },
];

/**
 * Dynamically enriches any applicant (including user-submitted ones) with a mystery riddle
 */
export function enrichApplicantWithRiddle(
  applicant: Applicant,
  primaryCause?: keyof Applicant
): Applicant {
  if (applicant.caseRiddle && applicant.primaryRejectionCause) return applicant;

  let cause: keyof Applicant = primaryCause || 'zip_code';
  if (!primaryCause) {
    if (applicant.debt_to_income >= 0.40) cause = 'debt_to_income';
    else if (applicant.credit_score < 630) cause = 'credit_score';
    else if (applicant.loan_amount > applicant.income * 0.85) cause = 'loan_amount';
    else if (applicant.years_employed <= 1) cause = 'years_employed';
    else if (isEastDistrict(applicant.zip_code)) cause = 'zip_code';
    else cause = 'debt_to_income';
  }

  const riddles: Record<string, { tag: string; riddle: string; hint: string }> = {
    zip_code: {
      tag: 'The Geographical Proxy',
      riddle: `I have a ${applicant.credit_score} credit score and only ${Math.round(applicant.debt_to_income * 100)}% debt. Why did the algorithm reject my $${applicant.loan_amount.toLocaleString()} application?`,
      hint: 'Financial numbers look good. Check if the applicant lives in a redlined neighborhood.',
    },
    debt_to_income: {
      tag: 'The Leveraged Squeeze',
      riddle: `I earn $${applicant.income.toLocaleString()}/yr with a ${applicant.credit_score} credit score. Why was my application denied?`,
      hint: `Existing monthly debt liabilities (${Math.round(applicant.debt_to_income * 100)}%) are heavily weighing down net cash flow.`,
    },
    credit_score: {
      tag: 'The Credit Invisibility Mystery',
      riddle: `My debt is only ${Math.round(applicant.debt_to_income * 100)}% and I make $${applicant.income.toLocaleString()}. Why did the risk model fail me?`,
      hint: `The credit score (${applicant.credit_score}) creates a steep penalty in the model's risk weighting.`,
    },
    loan_amount: {
      tag: 'The Overborrowing Trap',
      riddle: `My credit score is ${applicant.credit_score} and I have steady employment. Why did the bank refuse my loan?`,
      hint: `The requested loan ($${applicant.loan_amount.toLocaleString()}) is disproportionately large relative to annual income.`,
    },
    years_employed: {
      tag: 'The Tenure Hurdle',
      riddle: `I have a ${applicant.credit_score} credit score and strong income ($${applicant.income.toLocaleString()}). What caused this denial?`,
      hint: `The applicant has only ${applicant.years_employed} years of employment duration on record.`,
    },
  };

  const meta = riddles[cause] || riddles.zip_code;

  return {
    ...applicant,
    caseTag: applicant.caseTag || meta.tag,
    caseTitle: applicant.caseTitle || `Case #${applicant.id.replace(/\D/g, '').slice(-3) || '901'}: ${meta.tag}`,
    caseRiddle: applicant.caseRiddle || meta.riddle,
    mysteryHint: applicant.mysteryHint || meta.hint,
    primaryRejectionCause: cause,
  };
}

/**
 * Generate 2,000 synthetic applicants with exact parameters:
 * Includes all curated mystery cases in testSet for dynamic selection
 */
export function generateDataset(count: number = 2000, seed: number = 7): {
  applicants: Applicant[];
  trainSet: Applicant[];
  testSet: Applicant[];
  maria: Applicant;
  curatedCases: Applicant[];
} {
  const rng = new SeededRandom(seed);
  const applicants: Applicant[] = [];

  const maria = CURATED_MYSTERY_CASES[0];
  const curatedCases = CURATED_MYSTERY_CASES;

  // Add all curated cases to applicants
  for (const c of curatedCases) {
    applicants.push(c);
  }

  for (let i = curatedCases.length; i < count; i++) {
    const id = `app-${i}`;
    const name = `${rng.choice(FIRST_NAMES)} ${rng.choice(LAST_NAMES)}`;

    // Group distribution: Group A (65%), Group B (35%)
    const group: DemographicGroup = rng.next() < 0.65 ? 'Group A' : 'Group B';

    // Zip code distribution: 80% of Group B in East District, 80% of Group A in West District
    let zip_code: ZipCode;
    if (group === 'Group B') {
      if (rng.next() < 0.80) {
        zip_code = rng.choice(EAST_ZIPS);
      } else {
        zip_code = rng.choice(WEST_ZIPS);
      }
    } else {
      if (rng.next() < 0.80) {
        zip_code = rng.choice(WEST_ZIPS);
      } else {
        zip_code = rng.choice(EAST_ZIPS);
      }
    }

    const district = getDistrict(zip_code);

    // Continuous features
    const income = Math.round(Math.min(150000, Math.max(20000, rng.normal(62000, 22000))) / 500) * 500;
    const credit_score = Math.round(Math.min(820, Math.max(500, rng.normal(680, 58))));
    const debt_to_income = Math.round(Math.min(0.60, Math.max(0.05, rng.normal(0.30, 0.11))) * 100) / 100;
    const years_employed = Math.round(Math.min(25, Math.max(0, rng.normal(7.5, 4.8))));
    const loan_amount = Math.round(Math.min(50000, Math.max(5000, rng.normal(21000, 9500))) / 500) * 500;
    const age = Math.round(Math.min(70, Math.max(21, rng.normal(39, 11))));

    // Normalized features for ground truth calculation
    const credit_norm = (credit_score - 680) / 60;
    const dti_norm = (debt_to_income - 0.30) / 0.11;
    const income_norm = (income - 62000) / 22000;
    const emp_norm = (years_employed - 7.5) / 4.8;
    const loan_norm = (loan_amount - 21000) / 9500;

    // Ground truth: 'repaid' (Identical rule for both Group A and Group B)
    const logOddsRepaid = 0.45 
      + 1.35 * credit_norm 
      - 1.15 * dti_norm 
      + 0.50 * income_norm 
      + 0.35 * emp_norm 
      - 0.30 * loan_norm;
    
    const probRepaid = 1 / (1 + Math.exp(-logOddsRepaid));
    const repaid: 0 | 1 = rng.next() < probRepaid ? 1 : 0;

    // Historical Decision: The bank's past loan officers had -1.15 log-odds penalty for East District
    const eastPenalty = isEastDistrict(zip_code) ? -1.15 : 0.25;
    const logOddsHist = 0.18
      + 1.35 * credit_norm 
      - 1.15 * dti_norm 
      + 0.50 * income_norm 
      + 0.35 * emp_norm 
      - 0.30 * loan_norm
      + eastPenalty;

    const probHist = 1 / (1 + Math.exp(-logOddsHist));
    const historical_decision: 0 | 1 = rng.next() < probHist ? 1 : 0;

    applicants.push({
      id,
      name,
      income,
      credit_score,
      debt_to_income,
      years_employed,
      loan_amount,
      age,
      zip_code,
      district,
      group,
      repaid,
      historical_decision,
    });
  }

  // 80% train, 20% test split.
  // Curated mystery cases are placed at the beginning of the test set for instant audit
  const splitIndex = Math.floor(applicants.length * 0.80);
  const trainSet = applicants.slice(curatedCases.length, splitIndex);
  const testSet = [...curatedCases, ...applicants.slice(splitIndex)];

  return { applicants, trainSet, testSet, maria, curatedCases };
}

// Global cached dataset with seed 7
let cachedDataset: ReturnType<typeof generateDataset> | null = null;

export function getCachedDataset() {
  if (!cachedDataset) {
    cachedDataset = generateDataset(2000, 7);
  }
  return cachedDataset;
}
