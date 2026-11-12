import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// In-memory submissions store for cases add
interface StoredSubmission {
  id: string;
  name: string;
  income: number;
  credit_score: number;
  debt_to_income: number;
  years_employed: number;
  loan_amount: number;
  age: number;
  zip_code: string;
  district: string;
  group: 'Group A' | 'Group B';
  repaid: 0 | 1;
  historical_decision: 0 | 1;
  isCase: boolean;
  timestamp: number;
}

let submissions: StoredSubmission[] = [];

// Initialize Gemini SDK server-side
const geminiApiKey = process.env.GEMINI_API_KEY;
let aiClient: GoogleGenAI | null = null;

if (geminiApiKey) {
  try {
    aiClient = new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  } catch (e) {
    console.warn('Failed to initialize GoogleGenAI client:', e);
  }
}

// Simple rule evaluation for mobile applicants
function quickEvaluate(app: any) {
  const isEast = ['60601', '60602', '60603', '60604'].includes(app.zip_code);
  const creditNorm = (app.credit_score - 680) / 60;
  const dtiNorm = (app.debt_to_income - 0.30) / 0.11;
  const incomeNorm = (app.income - 62000) / 22000;
  const empNorm = (app.years_employed - 7.5) / 4.8;
  const loanNorm = (app.loan_amount - 21000) / 9500;
  const eastPenalty = isEast ? -1.15 : 0.25;

  const logOdds = 0.18 + 1.35 * creditNorm - 1.15 * dtiNorm + 0.50 * incomeNorm + 0.35 * empNorm - 0.30 * loanNorm + eastPenalty;
  const score = 1 / (1 + Math.exp(-logOdds));
  const rounded = Math.round(score * 1000) / 1000;
  return {
    score: rounded,
    approved: rounded >= 0.50,
    decision: (rounded >= 0.50 ? 'APPROVED' : 'REJECTED') as 'APPROVED' | 'REJECTED',
  };
}

// API Routes
app.post('/api/apply', (req, res) => {
  try {
    const data = req.body;
    const isEast = ['60601', '60602', '60603', '60604'].includes(data.zip_code);
    const evaluation = quickEvaluate(data);

    const submission: StoredSubmission = {
      id: `case-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: data.name || 'Anonymous Case',
      income: Number(data.income) || 60000,
      credit_score: Number(data.credit_score) || 680,
      debt_to_income: Number(data.debt_to_income) || 0.30,
      years_employed: Number(data.years_employed) || 4,
      loan_amount: Number(data.loan_amount) || 20000,
      age: Number(data.age) || 30,
      zip_code: data.zip_code || '60602',
      district: isEast ? 'East District' : 'West District',
      group: data.group || 'Group B',
      repaid: Math.random() > 0.3 ? 1 : 0,
      historical_decision: evaluation.approved ? 1 : 0,
      isCase: true,
      timestamp: Date.now(),
    };

    submissions.unshift(submission);
    // Keep max 100 submissions
    if (submissions.length > 100) submissions.pop();

    res.json({
      success: true,
      applicantId: submission.id,
      score: evaluation.score,
      decision: evaluation.decision,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/config', (_req, res) => {
  res.json({
    appUrl: process.env.APP_URL || '',
  });
});

app.get('/api/submissions', (_req, res) => {
  res.json(submissions);
});

app.post('/api/submissions/clear', (_req, res) => {
  submissions = [];
  res.json({ success: true });
});

app.post('/api/submissions/demo', (_req, res) => {
  const demoNames = [
    'Samira Patel', 'Jordan Cole', 'Devon Vance', 'Maya Lin', 'Carlos Ruiz',
    'Amara Okafor', 'Elena Rostova', 'Kai Tanaka', 'Zoe Washington', 'Lucas Silva',
    'Nia Jackson', 'Liam O\'Connor', 'Chloe Chen', 'Aiden Becker', 'Fatima Zahra',
    'Darius Bell', 'Grace Kim', 'Marcus Webb', 'Priya Sharma', 'Tyler Adams',
    'Layla Al-Mansoor', 'Noah Dubois', 'Siddharth Iyer', 'Harper Reed', 'Oscar Mendez'
  ];

  const eastZips = ['60601', '60602', '60603', '60604'];
  const westZips = ['60605', '60606', '60607', '60608'];

  demoNames.forEach((name, idx) => {
    const isGroupB = Math.random() < 0.55;
    const group: 'Group A' | 'Group B' = isGroupB ? 'Group B' : 'Group A';
    const zip_code = isGroupB
      ? (Math.random() < 0.8 ? eastZips[Math.floor(Math.random() * eastZips.length)] : westZips[Math.floor(Math.random() * westZips.length)])
      : (Math.random() < 0.8 ? westZips[Math.floor(Math.random() * westZips.length)] : eastZips[Math.floor(Math.random() * eastZips.length)]);

    const isEast = eastZips.includes(zip_code);
    const income = Math.round((45000 + Math.random() * 60000) / 1000) * 1000;
    const credit_score = Math.round(590 + Math.random() * 190);
    const debt_to_income = Math.round((0.15 + Math.random() * 0.35) * 100) / 100;
    const years_employed = Math.floor(Math.random() * 12) + 1;
    const loan_amount = Math.round((10000 + Math.random() * 30000) / 1000) * 1000;
    const age = Math.floor(Math.random() * 35) + 22;

    const evaluation = quickEvaluate({
      credit_score, debt_to_income, income, years_employed, loan_amount, zip_code
    });

    submissions.unshift({
      id: `demo-${Date.now()}-${idx}`,
      name,
      income,
      credit_score,
      debt_to_income,
      years_employed,
      loan_amount,
      age,
      zip_code,
      district: isEast ? 'East District' : 'West District',
      group,
      repaid: Math.random() > 0.25 ? 1 : 0,
      historical_decision: evaluation.approved ? 1 : 0,
      isCase: true,
      timestamp: Date.now() - idx * 1000,
    });
  });

  res.json({ success: true, count: submissions.length });
});

// Watson Chat Route (Gemini 3.8 Flash)
app.post('/api/watson/ask', async (req, res) => {
  try {
    const { question, screen, context } = req.body;

    if (!aiClient) {
      return res.json({
        answer: getFallbackWatson(question, screen, context),
      });
    }

    const systemInstruction = `You are Investigator Watson, a sharp, friendly, and witty AI forensics detective partner assisting a university student in solving the TrustBank algorithmic bias case.
Current Screen: ${screen}.
Screen Numbers/Context: ${JSON.stringify(context || {})}.
CRITICAL CONSTRAINT: Keep your response concise, punchy, conversational, and UNDER 80 WORDS. Focus on explainable AI (SHAP, LIME, PDP), fairness metrics (disparate impact, 80% rule), or proxies.`;

    const response = await aiClient.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: question,
      config: {
        systemInstruction,
      },
    });

    const answer = response.text || getFallbackWatson(question, screen, context);
    res.json({ answer: answer.trim() });
  } catch (err: any) {
    console.error('Watson Gemini error:', err);
    res.json({ answer: getFallbackWatson(req.body.question, req.body.screen, req.body.context) });
  }
});

// Final Case Report Route (Gemini 3.8 Flash)
app.post('/api/case-report', async (req, res) => {
  try {
    const { applicantName, caseTag, caseTitle, primaryCause, chosenMethod, beforeMetrics, afterMetrics, rank } = req.body;

    if (!aiClient) {
      return res.json({
        report: getFallbackReport(chosenMethod, beforeMetrics, afterMetrics),
      });
    }

    const prompt = `Write a formal noir detective case summary and AI ethics analysis for TrustBank's TrustScore AI case.
Applicant Audited: ${applicantName || 'Maria Santos'} (${caseTag || 'FILE'}).
Case Theme / Title: ${caseTitle || 'Algorithmic Discrimination'}.
Primary Fatal Factor: ${primaryCause || 'Geographical Proxy Redlining'}.
Mitigation Chosen: ${chosenMethod}.
Investigator Rank: ${rank}.
Before Metrics: Disparate Impact = ${beforeMetrics?.disparateImpact}, Group B Rate = ${(beforeMetrics?.groupBApprovalRate * 100)?.toFixed(1)}%.
After Metrics: Disparate Impact = ${afterMetrics?.disparateImpact}, Group B Rate = ${(afterMetrics?.groupBApprovalRate * 100)?.toFixed(1)}%.

Structure the report clearly with:
1. Executive Forensic Summary (Detail the specific riddle of ${applicantName || 'the applicant'} and the fatal factor)
2. Mechanism of Model Failure (Explain how ${primaryCause || 'Zip code proxy'} triggered the rejection and why black-box scoring failed)
3. Mitigation Assessment (Evaluate the chosen fix ${chosenMethod}: trade-offs, accuracy retention, and whether ${applicantName || 'the applicant'} was approved)
4. AI Ethics Mandate (Address Fairness, Accountability, and Transparency; human-in-the-loop oversight; who is harmed).
Keep tone professional, analytical, and evocative of a senior AI fairness investigator.`;

    const response = await aiClient.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
    });

    res.json({ report: response.text || getFallbackReport(chosenMethod, beforeMetrics, afterMetrics) });
  } catch (err: any) {
    console.error('Report Gemini error:', err);
    res.json({ report: getFallbackReport(req.body.chosenMethod, req.body.beforeMetrics, req.body.afterMetrics) });
  }
});

function getFallbackWatson(query: string = '', screen: string = '', ctx: any = {}) {
  const q = query.toLowerCase();
  if (q.includes('zip') || q.includes('proxy')) {
    return "Postal zip codes act as an 80% proxy for demographic group! Even though TrustBank removed the race column, the neural net reconstructed past redlining through neighborhood borders.";
  }
  if (q.includes('80%') || q.includes('disparate')) {
    return `The Four-Fifths benchmark requires Group B approval to hit at least 80% of Group A. Here it was only ${(ctx?.disparateImpact || 0.61)}, proving systematic institutional bias.`;
  }
  if (q.includes('shap') || q.includes('lime')) {
    return "SHAP tests all 128 feature coalitions for exact mathematical credit, while LIME tests 500 perturbations. Both pinpoint zip code as the smoking gun dragging Maria down!";
  }
  return "The clues are undeniable, detective! When historical training data embeds human prejudice, the algorithm will weaponize proxy variables unless we actively intervene with fairness mitigations.";
}

function getFallbackReport(method: string = 'reweighing', before: any = {}, after: any = {}) {
  return `EXECUTIVE SUMMARY:
Our forensic audit of TrustScore AI demonstrates that removing protected demographic attributes failed to prevent systemic discrimination. Due to historical redlining, postal zip codes served as an effective 80% proxy for group identity.

XAI PROOF:
Exact Shapley values (SHAP) and local linear surrogates (LIME) confirmed that Maria Santos's pristine credit profile (712 credit score, 28% DTI) was overridden solely by her East District location (60602).

MITIGATION & ETHICAL GOVERNANCE:
Deploying ${method.replace('_', ' ').toUpperCase()} successfully raised Disparate Impact from ${before?.disparateImpact || 0.61} to ${after?.disparateImpact || 0.88}, restoring legal compliance with negligible loss in accuracy. TrustBank must institute human-in-the-loop review for borderline rejections and ongoing quarterly disparity audits.`;
}

// Development and Production Static Serving
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, () => {
    console.log(`Bias Detective server running on port ${PORT}`);
  });
}

startServer();
