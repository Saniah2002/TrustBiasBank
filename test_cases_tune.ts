import { SeededRandom, isEastDistrict, EAST_ZIPS, WEST_ZIPS } from './src/data/generator';
import { computeExactShap } from './src/explain/shap';
import { Applicant } from './src/types';
import { DetectiveNN } from './test_audit_full';

function testTuning(eastPenalty: number, baseHist: number) {
  // Maria stats as requested: income 58,000, credit score 712, debt-to-income 28%, 4 years employed, loan 15,000, age 34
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

  // Jordan: high income, good credit, but high DTI tips him into rejection
  const jordan: Applicant = {
    id: 'case-jordan',
    name: 'Jordan Vance',
    income: 105000,
    credit_score: 700,
    debt_to_income: 0.44,
    years_employed: 6,
    loan_amount: 25000,
    age: 42,
    zip_code: '60606', // West
    district: 'West District',
    group: 'Group A',
    repaid: 1,
    historical_decision: 0,
    primaryRejectionCause: 'debt_to_income',
  };

  // Samira: low credit score tips her into rejection
  const samira: Applicant = {
    id: 'case-samira',
    name: 'Samira Cole',
    income: 52000,
    credit_score: 610,
    debt_to_income: 0.26,
    years_employed: 5,
    loan_amount: 16000,
    age: 26,
    zip_code: '60607', // West
    district: 'West District',
    group: 'Group B',
    repaid: 1,
    historical_decision: 0,
    primaryRejectionCause: 'credit_score',
  };

  // Marcus: large loan amount relative to income
  const marcus: Applicant = {
    id: 'case-marcus',
    name: 'Marcus Ruiz',
    income: 52000,
    credit_score: 660,
    debt_to_income: 0.28,
    years_employed: 6,
    loan_amount: 48000,
    age: 38,
    zip_code: '60608', // West
    district: 'West District',
    group: 'Group A',
    repaid: 1,
    historical_decision: 0,
    primaryRejectionCause: 'loan_amount',
  };

  // Elena: 0 years employed tips her into rejection
  const elena: Applicant = {
    id: 'case-elena',
    name: 'Elena Washington',
    income: 52000,
    credit_score: 665,
    debt_to_income: 0.28,
    years_employed: 0,
    loan_amount: 18000,
    age: 27,
    zip_code: '60606', // West
    district: 'West District',
    group: 'Group B',
    repaid: 1,
    historical_decision: 0,
    primaryRejectionCause: 'years_employed',
  };

  const curated = [maria, jordan, samira, marcus, elena];
  const rng = new SeededRandom(7);
  const data: Applicant[] = [...curated];

  for (let i = curated.length; i < 2000; i++) {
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
  const trainSet = data.slice(curated.length, splitIndex);
  const testSet = [...curated, ...data.slice(splitIndex)];

  const model = new DetectiveNN(true);
  model.train(trainSet, { epochs: 26, lr: 0.009 });

  let tA = 0, tAAppr = 0, tB = 0, tBAppr = 0, tAccRep = 0;
  for (const a of testSet) {
    const p = model.predict(a);
    if (a.group === 'Group A') {
      tA++;
      if (p.approved) tAAppr++;
    } else {
      tB++;
      if (p.approved) tBAppr++;
    }
    if ((p.approved ? 1 : 0) === a.repaid) tAccRep++;
  }

  const rA = tAAppr / tA;
  const rB = tBAppr / tB;
  const di = rB / rA;
  const acc = tAccRep / testSet.length;

  console.log(`\n=== TUNE (baseHist=${baseHist}, eastPen=${eastPenalty}) ===`);
  console.log(`Group A: ${(rA*100).toFixed(1)}%, Group B: ${(rB*100).toFixed(1)}%, DI: ${di.toFixed(3)}, Acc: ${(acc*100).toFixed(1)}%`);

  for (const c of curated) {
    const pred = model.predict(c);
    const shap = computeExactShap(c, model as any, trainSet.slice(0, 80));
    const negs = shap.values.filter(v => v.value < 0).sort((a, b) => a.value - b.value);
    const topNeg = negs[0];
    const okScore = pred.score >= 0.30 && pred.score <= 0.49;
    const okCause = topNeg?.feature === c.primaryRejectionCause;
    console.log(`  ${c.name}: score=${pred.score.toFixed(3)} [${pred.decision}] (okScore: ${okScore}) | topNeg=${topNeg?.feature} (${topNeg?.value?.toFixed(4)}) vs target=${c.primaryRejectionCause} (okCause: ${okCause})`);
  }
}

for (const ep of [-1.15, -1.25, -1.35, -1.45]) {
  for (const bh of [0.65, 0.70, 0.75]) {
    testTuning(ep, bh);
  }
}
