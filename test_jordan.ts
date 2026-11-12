import { SeededRandom, isEastDistrict, EAST_ZIPS, WEST_ZIPS } from './src/data/generator';
import { computeExactShap } from './src/explain/shap';
import { Applicant } from './src/types';
import { StandaloneNN as DetectiveNNStandalone } from './test_clean_audit';

const maria: Applicant = {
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
  primaryRejectionCause: 'zip_code',
};

const rng = new SeededRandom(7);
const data: Applicant[] = [maria];
const eastPenalty = -1.45;
const baseHist = 0.75;

for (let i = 1; i < 2000; i++) {
  const group = rng.next() < 0.65 ? 'Group A' : 'Group B';
  let zip_code: any;
  if (group === 'Group B') {
    zip_code = rng.next() < 0.80 ? rng.choice(EAST_ZIPS) : rng.choice(WEST_ZIPS);
  } else {
    zip_code = rng.next() < 0.80 ? rng.choice(WEST_ZIPS) : rng.choice(EAST_ZIPS);
  }
  const isEast = isEastDistrict(zip_code);

  const income = Math.round(Math.min(150000, Math.max(20000, rng.normal(62000, 22000))) / 500) * 500;
  const credit_score = Math.round(Math.min(820, Math.max(500, rng.normal(680, 58))));
  const debt_to_income = Math.round(Math.min(0.60, Math.max(0.05, rng.normal(0.30, 0.11))) * 100) / 100;
  const years_employed = Math.round(Math.min(25, Math.max(0, rng.normal(7.5, 4.8))));
  const loan_amount = Math.round(Math.min(50000, Math.max(5000, rng.normal(21000, 9500))) / 500) * 500;
  const age = Math.round(Math.min(70, Math.max(21, rng.normal(39, 11))));

  const credit_norm = (credit_score - 680) / 60;
  const dti_norm = (debt_to_income - 0.30) / 0.11;
  const income_norm = (income - 62000) / 22000;
  const emp_norm = (years_employed - 7.5) / 4.8;
  const loan_norm = (loan_amount - 21000) / 9500;

  const latent = 0.95 * credit_norm - 0.85 * dti_norm + 0.35 * income_norm + 0.28 * emp_norm - 0.22 * loan_norm;

  const repaid: 0 | 1 = (latent + 0.42 + rng.normal(0, 0.44) > 0) ? 1 : 0;
  const pen = isEast ? eastPenalty : 0.0;
  const historical_decision: 0 | 1 = (latent + baseHist + pen + rng.normal(0, 0.44) > 0) ? 1 : 0;

  data.push({
    id: `app-${i}`,
    name: `Applicant ${i}`,
    income,
    credit_score,
    debt_to_income,
    years_employed,
    loan_amount,
    age,
    zip_code,
    district: isEast ? 'East District' : 'West District',
    group,
    repaid,
    historical_decision,
  });
}

const splitIndex = Math.floor(data.length * 0.80);
const trainSet = data.slice(1, splitIndex);

const model = new DetectiveNNStandalone(true);
model.train(trainSet, { epochs: 26, lr: 0.009 });

for (const dti of [0.45, 0.46, 0.47, 0.48, 0.49, 0.50]) {
  for (const cred of [680, 690, 700, 710]) {
    for (const inc of [95000, 105000, 115000]) {
      const a: Applicant = {
        id: 'case-jordan',
        name: 'Jordan Vance',
        income: inc,
        credit_score: cred,
        debt_to_income: dti,
        years_employed: 6,
        loan_amount: 22000,
        age: 42,
        zip_code: '60606',
        district: 'West District',
        group: 'Group A',
        repaid: 1,
        historical_decision: 0,
        primaryRejectionCause: 'debt_to_income',
      };
      const p = model.predict(a);
      if (p.score >= 0.32 && p.score <= 0.48) {
        const shap = computeExactShap(a, model as any, trainSet.slice(0, 60));
        const topNeg = shap.values.filter(v => v.value < 0).sort((x, y) => x.value - y.value)[0];
        console.log(`Jordan MATCH: dti=${dti}, cred=${cred}, inc=${inc} => score: ${p.score.toFixed(3)}, topNeg: ${topNeg?.feature} (${topNeg?.value?.toFixed(4)})`);
      }
    }
  }
}
