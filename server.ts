import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { getCachedDataset, SeededRandom, EAST_ZIPS, WEST_ZIPS, getDistrict, ALL_ZIPS } from './src/data/generator';
import { getBaselineModel } from './src/model/trustScoreModel';
import { buildTemplateReport, CaseReportFacts } from './src/report/caseReport';
import type { Applicant, ZipCode, DemographicGroup } from './src/types';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-3.8-flash';

app.use(express.json());

// The same seed-7 dataset and trained TrustScore model the browser uses,
// so a phone submission gets exactly the score the projector shows.
const { trainSet } = getCachedDataset();
const model = getBaselineModel(trainSet);

// In-memory submissions store for "cases add"
interface StoredSubmission extends Applicant {
  isCase: boolean;
  timestamp: number;
}

let submissions: StoredSubmission[] = [];

// ------------------------------------------------------------------
// Gemini connection
// ------------------------------------------------------------------
const PLACEHOLDER_KEYS = new Set(['', 'MY_GEMINI_API_KEY', 'YOUR_API_KEY']);
const geminiApiKey = [process.env.GEMINI_API_KEY, process.env.API_KEY, process.env.GOOGLE_API_KEY]
  .map(k => (k || '').trim())
  .find(k => !PLACEHOLDER_KEYS.has(k));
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
    console.warn('[Gemini] Failed to initialize the GoogleGenAI client:', e);
  }
}

if (aiClient) {
  console.log(`[Gemini] Connected: Ask Watson and the case report will use ${GEMINI_MODEL}.`);
} else {
  console.warn('[Gemini] NOT connected: no GEMINI_API_KEY found. Ask Watson will show an offline notice and the case report will use the labelled template.');
}

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------
const clampNum = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

function buildApplicant(data: any, id: string): StoredSubmission {
  const zip: ZipCode = ALL_ZIPS.includes(data.zip_code) ? data.zip_code : '60602';
  const group: DemographicGroup = data.group === 'Group A' ? 'Group A' : 'Group B';
  return {
    id,
    name: String(data.name || 'Anonymous Case').slice(0, 60),
    income: Math.round(clampNum(data.income, 10000, 300000, 60000)),
    credit_score: Math.round(clampNum(data.credit_score, 300, 850, 680)),
    debt_to_income: Math.round(clampNum(data.debt_to_income, 0, 1, 0.3) * 100) / 100,
    years_employed: Math.round(clampNum(data.years_employed, 0, 50, 4)),
    loan_amount: Math.round(clampNum(data.loan_amount, 1000, 200000, 20000)),
    age: Math.round(clampNum(data.age, 18, 100, 30)),
    zip_code: zip,
    district: getDistrict(zip),
    group,
    repaid: 1, // unknown for live submissions; not used in any live metric
    historical_decision: 0,
    isCase: true,
    timestamp: Date.now(),
  };
}

// ------------------------------------------------------------------
// API Routes
// ------------------------------------------------------------------
app.post('/api/apply', (req, res) => {
  try {
    const submission = buildApplicant(req.body || {}, `case-${Date.now()}-${submissions.length + 1}`);
    const evaluation = model.predict(submission);
    submission.historical_decision = evaluation.approved ? 1 : 0;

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
    geminiConnected: !!aiClient,
  });
});

app.get('/api/submissions', (_req, res) => {
  res.json(submissions);
});

app.post('/api/submissions/clear', (_req, res) => {
  submissions = [];
  res.json({ success: true });
});

// 25 demo cases generated with the seeded random generator: identical on every run,
// and clicking twice never adds duplicates.
const DEMO_NAMES = [
  'Samira Patel', 'Jordan Cole', 'Devon Vance', 'Maya Lin', 'Carlos Ruiz',
  'Amara Okafor', 'Elena Rostova', 'Kai Tanaka', 'Zoe Washington', 'Lucas Silva',
  'Nia Jackson', 'Liam O\'Connor', 'Chloe Chen', 'Aiden Becker', 'Fatima Zahra',
  'Darius Bell', 'Grace Kim', 'Marcus Webb', 'Priya Sharma', 'Tyler Adams',
  'Layla Al-Mansoor', 'Noah Dubois', 'Siddharth Iyer', 'Harper Reed', 'Oscar Mendez',
];

function buildDemoCases(): StoredSubmission[] {
  const rng = new SeededRandom(2026);
  const now = Date.now();
  return DEMO_NAMES.map((name, idx) => {
    const group: DemographicGroup = rng.next() < 0.55 ? 'Group B' : 'Group A';
    const homeDistrict = group === 'Group B' ? EAST_ZIPS : WEST_ZIPS;
    const otherDistrict = group === 'Group B' ? WEST_ZIPS : EAST_ZIPS;
    const zip_code = rng.next() < 0.8 ? rng.choice(homeDistrict) : rng.choice(otherDistrict);
    // Same distributions as the seed-7 training data (src/data/generator.ts)
    const clip = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    const demo = buildApplicant(
      {
        name,
        income: Math.round(clip(rng.normal(62000, 22000), 20000, 150000) / 500) * 500,
        credit_score: Math.round(clip(rng.normal(680, 58), 500, 820)),
        debt_to_income: Math.round(clip(rng.normal(0.30, 0.11), 0.05, 0.60) * 100) / 100,
        years_employed: Math.round(clip(rng.normal(7.5, 4.8), 0, 25)),
        loan_amount: Math.round(clip(rng.normal(21000, 9500), 5000, 50000) / 500) * 500,
        age: Math.round(clip(rng.normal(39, 11), 21, 70)),
        zip_code,
        group,
      },
      `demo-${String(idx + 1).padStart(2, '0')}`
    );
    demo.timestamp = now - idx * 1000;
    demo.historical_decision = model.predict(demo).approved ? 1 : 0;
    return demo;
  });
}

app.post('/api/submissions/demo', (_req, res) => {
  const existing = new Set(submissions.map(s => s.id));
  const fresh = buildDemoCases().filter(d => !existing.has(d.id));
  submissions = [...fresh, ...submissions].slice(0, 100);
  res.json({ success: true, added: fresh.length, count: submissions.length });
});

// ------------------------------------------------------------------
// Watson Chat Route (Gemini)
// ------------------------------------------------------------------
app.post('/api/watson/ask', async (req, res) => {
  const { question, screen, context } = req.body || {};

  if (!aiClient) {
    return res.json({ answer: '', source: 'offline' });
  }

  try {
    const systemInstruction = `You are Investigator Watson, a sharp, friendly AI forensics partner helping a university student audit TrustBank's loan model in the game "Bias Detective".
Current screen: ${screen}.
Live case numbers (JSON, the only facts you may cite): ${JSON.stringify(context || {})}
Rules: answer in UNDER 80 WORDS, conversational and concrete. Use only the numbers above; never invent numbers. Explain SHAP, LIME, PDP, counterfactuals, disparate impact, equal opportunity or proxies as needed.`;

    const response = await aiClient.models.generateContent({
      model: GEMINI_MODEL,
      contents: String(question || ''),
      config: { systemInstruction },
    });

    const answer = (response.text || '').trim();
    if (!answer) return res.json({ answer: '', source: 'offline' });
    res.json({ answer, source: 'gemini' });
  } catch (err: any) {
    console.error('[Gemini] Watson request failed:', err?.message || err);
    res.json({ answer: '', source: 'offline' });
  }
});

// ------------------------------------------------------------------
// Final Case Report Route (Gemini, with a labelled template fallback)
// ------------------------------------------------------------------
app.post('/api/case-report', async (req, res) => {
  const facts: CaseReportFacts | undefined = req.body?.facts;
  if (!facts || !facts.applicant || !facts.before || !facts.after) {
    return res.status(400).json({ error: 'Missing case facts' });
  }

  const template = () => res.json({ report: buildTemplateReport(facts), source: 'template' });
  if (!aiClient) return template();

  try {
    const prompt = `Write the findings section of a formal noir-detective case report for the "Bias Detective" TrustBank audit.
Use ONLY these facts (JSON). Do not invent any numbers, names or outcomes; if something is not in the facts, leave it out.
${JSON.stringify(facts, null, 2)}

Structure, plain text with these numbered headings:
1. FINDINGS: why ${facts.applicant.name} was scored as they were (cite the SHAP cause and value) and what the fairness audit showed.
2. MITIGATION ASSESSMENT: what the chosen fix (${facts.chosenFix}) changed: disparate impact, accuracy, equal opportunity, and ${facts.applicant.name}'s before/after decision. Be honest if it failed or made things worse, and weigh the remainingRisks items (they are also listed separately on the page, so do not just repeat them as a list).
3. ETHICS & ACCOUNTABILITY: fairness, accountability, transparency, human oversight, who could be harmed.
Keep it under 300 words, professional and analytical.`;

    const response = await aiClient.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
    });

    const report = (response.text || '').trim();
    if (!report) return template();
    res.json({ report, source: 'gemini' });
  } catch (err: any) {
    console.error('[Gemini] Case report request failed:', err?.message || err);
    template();
  }
});

// ------------------------------------------------------------------
// Development and Production Static Serving
// ------------------------------------------------------------------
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
