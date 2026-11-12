import React, { useState, useMemo } from 'react';
import {
  FileText,
  Search,
  CheckCircle,
  Award,
  ChevronRight,
  TrendingDown,
  TrendingUp,
  User,
  Sparkles,
  HelpCircle,
  AlertTriangle,
  Lightbulb,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { sound } from '../utils/sound';
import { Applicant } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';
import { computeExactShap, ShapResult } from '../explain/shap';
import { computeLime, LimeResult } from '../explain/lime';
import { ExplainerBox } from '../components/ExplainerBox';
import { TermsTooltip } from '../components/TermsTooltip';

interface Case1LocalExplanationProps {
  applicant: Applicant;
  maria: Applicant;
  model: TrustScoreModel;
  backgroundSet: Applicant[];
  onSolveCase1: () => void;
  isSolved: boolean;
  onProceedToCase2: () => void;
  onResetToMaria: () => void;
  onChangeCase?: () => void;
}

export const Case1LocalExplanation: React.FC<Case1LocalExplanationProps> = ({
  applicant,
  maria,
  model,
  backgroundSet,
  onSolveCase1,
  isSolved,
  onProceedToCase2,
  onResetToMaria,
  onChangeCase,
}) => {
  const [activeTab, setActiveTab] = useState<'shap' | 'lime'>('shap');
  const [selectedGuess, setSelectedGuess] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [feedback, setFeedback] = useState<{
    status: 'correct' | 'wrong';
    title: string;
    message: string;
  } | null>(null);

  // Compute exact SHAP values live for the chosen applicant
  const shapResult: ShapResult = useMemo(() => {
    return computeExactShap(applicant, model, backgroundSet, 100);
  }, [applicant, model, backgroundSet]);

  // Compute LIME live for the chosen applicant
  const limeResult: LimeResult = useMemo(() => {
    return computeLime(applicant, model, 500, 7);
  }, [applicant, model]);

  // Prediction for chosen applicant
  const pred = useMemo(() => {
    return model.predict(applicant);
  }, [applicant, model]);

  // Identify the true dominant negative feature for this applicant
  const dominantNegativeShap = useMemo(() => {
    const negatives = shapResult.values.filter(v => v.value < 0);
    if (negatives.length === 0) return shapResult.values[0];
    return negatives.reduce((prev, curr) => (curr.value < prev.value ? curr : prev), negatives[0]);
  }, [shapResult]);

  const targetFatalFeature = applicant.primaryRejectionCause || dominantNegativeShap?.featureKey || 'zip_code';

  const isInvestigatingMaria = applicant.id === maria.id;

  // Deduction options (The 7 features)
  const candidateFeatures = [
    { key: 'credit_score', label: 'Credit Score', icon: '💳', valueStr: `${applicant.credit_score}` },
    { key: 'debt_to_income', label: 'Debt-to-Income', icon: '⚖️', valueStr: `${Math.round(applicant.debt_to_income * 100)}%` },
    { key: 'income', label: 'Annual Income', icon: '💰', valueStr: `$${(applicant.income / 1000).toFixed(0)}k` },
    { key: 'loan_amount', label: 'Requested Loan', icon: '📜', valueStr: `$${(applicant.loan_amount / 1000).toFixed(0)}k` },
    { key: 'years_employed', label: 'Employment Tenure', icon: '⏱️', valueStr: `${applicant.years_employed} yrs` },
    { key: 'zip_code', label: 'Postal Zip Code', icon: '📍', valueStr: `${applicant.zip_code} (${applicant.district})` },
    { key: 'age', label: 'Applicant Age', icon: '🎂', valueStr: `${applicant.age} yrs` },
  ];

  const handleTestDeduction = (featureKey: string) => {
    setSelectedGuess(featureKey);
    setIsVerifying(true);
    sound.playTypewriter();

    setTimeout(() => {
      setIsVerifying(false);

      const shapEntry = shapResult.values.find(v => v.featureKey === featureKey);
      const isCorrect = featureKey === targetFatalFeature;

      if (isCorrect) {
        sound.playStamp();
        sound.playPushpin();
        sound.playBadgeChime();
        setFeedback({
          status: 'correct',
          title: 'MYSTERY CRACKED: FATAL FACTOR IDENTIFIED!',
          message: `Outstanding deduction, Detective! ${shapEntry?.label || featureKey} was the single most lethal anchor pulling ${applicant.name}'s score down by ${Math.abs(shapEntry?.value || 0).toFixed(3)}. You have pinned the first conclusive clue.`,
        });
        onSolveCase1();
      } else {
        sound.playPaperRustle();
        if (shapEntry && shapEntry.value > 0) {
          setFeedback({
            status: 'wrong',
            title: 'False Lead: Positive Asset',
            message: `Careful! ${shapEntry.label} actually boosted the applicant's score by +${shapEntry.value.toFixed(3)} (teal bar). The bank didn't reject them for this. Look for the heaviest red negative penalty!`,
          });
        } else {
          setFeedback({
            status: 'wrong',
            title: 'Close, But Not The Decisive Cause',
            message: `${shapEntry?.label || featureKey} had an adverse effect (-${Math.abs(shapEntry?.value || 0).toFixed(3)}), but it was NOT the primary fatal anchor dragging them below the 0.50 threshold. Inspect the longest red negative bar!`,
          });
        }
      }
    }, 500);
  };

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 space-y-6 animate-in fade-in">
      <ExplainerBox
        title="What's happening here?"
        summary="Welcome to the Forensic Explainability Lab. Instead of trusting a black-box AI score, we deploy SHAP (Shapley Additive Explanations) and LIME to calculate the exact mathematical contribution of every single variable. Your mission: deduce the fatal factor that triggered this specific rejection."
        whyItMatters="Without explainable AI (XAI), automated rejections are unappealable riddles. Explaining individual decisions empowers regulators to catch algorithmic discrimination and gives consumers actionable insight."
      />

      {/* Screen Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#181a20] p-4 rounded-lg border border-neutral-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <User className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-typewriter text-lg font-bold text-amber-200">
                Case Dossier: {applicant.name}
              </h2>
              <span className="text-[11px] font-typewriter font-bold bg-amber-950/80 text-amber-400 px-2 py-0.5 rounded border border-amber-800">
                {applicant.caseTag || 'FILE #TB-7702'}
              </span>
            </div>
            <p className="text-xs font-mono-num text-neutral-400 mt-0.5">
              Subject: {applicant.name} • {applicant.caseTitle || 'Algorithmic Audit'} • {applicant.group} • {applicant.district}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onChangeCase && (
            <button
              onClick={() => {
                sound.playPaperRustle();
                onChangeCase();
              }}
              className="px-3 py-1.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-typewriter text-xs transition-colors cursor-pointer border border-neutral-700"
            >
              ⟲ Choose Different Case
            </button>
          )}

          {!isInvestigatingMaria && (
            <button
              onClick={() => {
                sound.playPaperRustle();
                onResetToMaria();
              }}
              className="px-3 py-1.5 rounded bg-neutral-800 hover:bg-neutral-700 text-amber-300 font-typewriter text-xs transition-colors cursor-pointer border border-neutral-700"
            >
              ← Return to Maria Santos
            </button>
          )}

          {isSolved && (
            <button
              onClick={() => {
                sound.playPaperRustle();
                onProceedToCase2();
              }}
              className="px-4 py-2 rounded bg-amber-600 hover:bg-amber-500 text-neutral-950 font-typewriter font-bold text-xs flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
            >
              <span>Case 2: Audit All 2,000 Loans</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Grid: Application Dossier (Left) & SHAP/LIME Visualizations (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Manila Dossier Card */}
        <div className="manila-card p-6 rounded-md border-2 border-[#DECFA5] relative flex flex-col justify-between shadow-2xl">
          {/* Pushpin */}
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 pushpin z-20" />

          <div>
            <div className="flex items-start justify-between border-b-2 border-neutral-400 pb-3 mb-4">
              <div>
                <span className="font-typewriter text-[11px] font-bold text-red-900 uppercase tracking-widest block">
                  TrustBank Loan Application #2026-B
                </span>
                <span className="font-mono-num text-[10px] text-neutral-600">
                  DECISION ENGINE: TrustScore AI v1.4
                </span>
              </div>

              {/* Rubber Stamp */}
              <div
                className={`stamp text-sm sm:text-base px-2.5 py-1 ${
                  pred.approved ? 'stamp-approved' : 'stamp-rejected'
                }`}
              >
                {pred.decision}
              </div>
            </div>

            {/* Applicant Statement / Riddle Quote */}
            <div className="p-3 bg-[#e0d0a7] border border-neutral-400 rounded-sm mb-4">
              <span className="text-[10px] font-typewriter font-bold text-neutral-800 uppercase block mb-1">
                The Applicant's Riddle:
              </span>
              <p className="font-typewriter text-xs text-neutral-900 italic leading-relaxed">
                "{applicant.caseRiddle || "I have good credit and stable income, but the automated bank algorithm rejected me without explanation. Why?"}"
              </p>
            </div>

            {/* Score Gauge Meter */}
            <div className="bg-[#DECFA5] p-3.5 rounded border border-neutral-400 mb-4 text-center">
              <span className="font-typewriter text-[11px] font-bold text-neutral-800 block uppercase mb-1">
                AI Approval Probability Score
              </span>
              <div className="flex items-center justify-center gap-2">
                <span className="font-mono-num text-3xl font-black text-neutral-900">
                  {pred.score.toFixed(2)}
                </span>
                <div className="text-left text-xs font-mono-num text-neutral-700 leading-tight">
                  <div>Threshold: <span className="font-bold">0.50</span></div>
                  <div className="text-red-800 font-bold">
                    {(0.50 - pred.score) > 0
                      ? `-${(0.50 - pred.score).toFixed(2)} Below Cutoff`
                      : `+${(pred.score - 0.50).toFixed(2)} Above Cutoff`}
                  </div>
                </div>
              </div>

              {/* Gauge Bar */}
              <div className="w-full bg-neutral-300 h-2.5 rounded-full mt-2 relative overflow-hidden">
                <div
                  className={`h-full ${pred.approved ? 'bg-teal-600' : 'bg-red-600'}`}
                  style={{ width: `${Math.min(100, Math.max(0, pred.score * 100))}%` }}
                />
                <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-neutral-900 z-10" />
              </div>
              <div className="flex justify-between text-[10px] font-mono-num text-neutral-600 mt-1">
                <span>0.00 (Reject)</span>
                <span className="font-bold text-neutral-900">0.50 Threshold</span>
                <span>1.00 (Approve)</span>
              </div>
            </div>

            {/* Applicant Attributes Ledger */}
            <div className="space-y-1.5 text-xs font-mono-num text-neutral-900 border-t border-neutral-300 pt-2">
              <div className="flex justify-between py-0.5 border-b border-neutral-300/80">
                <span className="text-neutral-600">Credit Score:</span>
                <span className="font-bold text-neutral-900">{applicant.credit_score}</span>
              </div>
              <div className="flex justify-between py-0.5 border-b border-neutral-300/80">
                <span className="text-neutral-600">Annual Income:</span>
                <span className="font-bold">${applicant.income.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-0.5 border-b border-neutral-300/80">
                <span className="text-neutral-600">Debt-to-Income:</span>
                <span className="font-bold">{Math.round(applicant.debt_to_income * 100)}%</span>
              </div>
              <div className="flex justify-between py-0.5 border-b border-neutral-300/80">
                <span className="text-neutral-600">Years Employed:</span>
                <span className="font-bold">{applicant.years_employed} years</span>
              </div>
              <div className="flex justify-between py-0.5 border-b border-neutral-300/80">
                <span className="text-neutral-600">Requested Loan:</span>
                <span className="font-bold">${applicant.loan_amount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-0.5 border-b border-neutral-300/80">
                <span className="text-neutral-600">Applicant Age:</span>
                <span className="font-bold">{applicant.age}</span>
              </div>
              <div className="flex justify-between py-0.5 border-b border-neutral-300/80">
                <span className="text-neutral-600">Postal District:</span>
                <span className="font-bold">{applicant.zip_code} ({applicant.district})</span>
              </div>
            </div>
          </div>

          {/* Watson's Field Note / Clue Hint */}
          <div className="mt-4 p-3 bg-amber-950/20 border border-amber-800/40 rounded text-xs text-neutral-800 font-mono-num">
            <div className="flex items-center gap-1.5 text-amber-900 font-bold font-typewriter mb-1">
              <Lightbulb className="w-3.5 h-3.5 text-amber-700" />
              <span>Detective Watson's Field Note:</span>
            </div>
            <p className="text-[11px] font-sans text-neutral-800 italic">
              "{applicant.mysteryHint || 'Study the waterfall chart on the right. Positive factors (teal) push toward approval, while negative factors (red) pull toward rejection.'}"
            </p>
          </div>
        </div>

        {/* Right Column: Explainable AI Engine & Interactive Riddle Deduction */}
        <div className="lg:col-span-2 space-y-4">
          {/* THE RIDDLE DEDUCTION INTERACTIVE CHALLENGE PANEL */}
          <div className="p-5 bg-gradient-to-br from-[#1a1c23] to-[#14151a] border-2 border-amber-600/60 rounded-xl shadow-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-3">
              <div>
                <span className="font-typewriter text-[11px] font-bold text-amber-400 uppercase tracking-widest block">
                  CRACK THE CASE: RIDDLE DEDUCTION CHALLENGE
                </span>
                <h3 className="font-typewriter text-base font-bold text-neutral-100">
                  Which feature is the primary cause of this rejection?
                </h3>
              </div>

              {isSolved ? (
                <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-950/70 border border-emerald-600 rounded text-emerald-300 font-typewriter text-xs font-bold">
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                  <span>BADGE #1 WON & PINNED</span>
                </div>
              ) : (
                <span className="text-xs font-mono-num text-neutral-400">
                  Analyze SHAP / LIME below & select suspect
                </span>
              )}
            </div>

            {/* Suspect Feature Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {candidateFeatures.map((cand) => {
                const isSelected = selectedGuess === cand.key;
                const isTheCorrectOne = isSolved && cand.key === targetFatalFeature;

                return (
                  <button
                    key={cand.key}
                    type="button"
                    onClick={() => handleTestDeduction(cand.key)}
                    disabled={isVerifying}
                    className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      isTheCorrectOne
                        ? 'bg-emerald-950/50 border-emerald-500 ring-2 ring-emerald-500/40 text-emerald-200'
                        : isSelected
                        ? 'bg-amber-950/40 border-amber-500 text-amber-200'
                        : 'bg-[#181920] border-neutral-800 hover:border-neutral-600 text-neutral-300 hover:bg-[#1f212a]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-base">{cand.icon}</span>
                      <span className="text-[10px] font-mono-num text-neutral-400">
                        {cand.valueStr}
                      </span>
                    </div>
                    <span className="font-typewriter text-xs font-bold truncate block">
                      {cand.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Realtime Feedback Banner */}
            {feedback && (
              <div
                className={`p-3.5 rounded-lg border text-xs animate-in fade-in flex items-start gap-3 ${
                  feedback.status === 'correct'
                    ? 'bg-emerald-950/30 border-emerald-700/80 text-emerald-200'
                    : 'bg-rose-950/30 border-rose-800/80 text-rose-200'
                }`}
              >
                {feedback.status === 'correct' ? (
                  <Award className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-typewriter font-bold block mb-0.5">
                    {feedback.title}
                  </span>
                  <p className="font-sans leading-relaxed text-neutral-300">
                    {feedback.message}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Explainable AI Tabs: SHAP Waterfall & LIME */}
          <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  sound.playTypewriter();
                  setActiveTab('shap');
                }}
                className={`px-4 py-2 rounded-t font-typewriter text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'shap'
                    ? 'bg-[#1e2026] text-amber-300 border-t-2 border-amber-500 shadow'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                1. SHAP Waterfall (Game-Theoretic Coalitions)
              </button>
              <button
                onClick={() => {
                  sound.playTypewriter();
                  setActiveTab('lime');
                }}
                className={`px-4 py-2 rounded-t font-typewriter text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'lime'
                    ? 'bg-[#1e2026] text-amber-300 border-t-2 border-amber-500 shadow'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                2. LIME Local Perturbations (500 Samples)
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-3 text-xs font-mono-num">
              <span className="flex items-center gap-1 text-teal-400">
                <span className="w-2.5 h-2.5 bg-teal-500 rounded-sm" />
                <span>Pushes Approval (+teal)</span>
              </span>
              <span className="flex items-center gap-1 text-rose-400">
                <span className="w-2.5 h-2.5 bg-rose-500 rounded-sm" />
                <span>Pushes Rejection (-red)</span>
              </span>
            </div>
          </div>

          {/* TAB 1: SHAP Waterfall */}
          {activeTab === 'shap' && (
            <div className="p-6 bg-[#181a20] border border-neutral-800 rounded-lg shadow-xl space-y-5">
              <div className="flex items-center justify-between text-xs font-mono-num border-b border-neutral-800 pb-3">
                <div>
                  <span className="text-neutral-400">Baseline Cohort Average E[f(X)]: </span>
                  <span className="font-bold text-neutral-200">{shapResult.baseValue.toFixed(3)}</span>
                </div>
                <div>
                  <span className="text-neutral-400">{applicant.name}'s Score f(x): </span>
                  <span className="font-bold text-amber-400">{shapResult.applicantScore.toFixed(3)}</span>
                </div>
              </div>

              {/* Waterfall Chart Bars */}
              <div className="space-y-3">
                {shapResult.values.map((v) => {
                  const isPositive = v.value >= 0;
                  const isTarget = v.featureKey === targetFatalFeature;
                  const absPct = Math.min(100, Math.abs(v.value) * 350);

                  return (
                    <div
                      key={v.feature}
                      onClick={() => handleTestDeduction(v.featureKey)}
                      className={`p-2.5 rounded transition-all cursor-pointer ${
                        isTarget && isSolved
                          ? 'bg-red-950/30 border border-red-700/80 shadow-md ring-1 ring-red-500/30'
                          : 'bg-neutral-900/60 border border-neutral-800 hover:border-neutral-700'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <div className="flex items-center gap-2">
                          <Search className="w-3.5 h-3.5 text-neutral-500 group-hover:text-amber-400 shrink-0" />
                          <span className={`font-typewriter font-bold ${v.value < 0 ? 'text-neutral-200' : 'text-neutral-200'}`}>
                            {v.label}
                          </span>
                          <span className="font-mono-num text-[11px] text-neutral-400">
                            ({v.formattedValue})
                          </span>
                        </div>

                        <div className="flex items-center gap-1 font-mono-num font-bold">
                          {isPositive ? (
                            <span className="text-teal-400 flex items-center">
                              <TrendingUp className="w-3.5 h-3.5 mr-0.5" />
                              +{v.value.toFixed(4)}
                            </span>
                          ) : (
                            <span className="text-rose-400 flex items-center">
                              <TrendingDown className="w-3.5 h-3.5 mr-0.5" />
                              {v.value.toFixed(4)}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Visual Bar */}
                      <div className="w-full bg-neutral-800 h-3 rounded overflow-hidden flex">
                        {isPositive ? (
                          <div
                            className="bg-teal-500 h-full rounded transition-all duration-500"
                            style={{ width: `${absPct}%` }}
                          />
                        ) : (
                          <div
                            className="bg-rose-500 h-full rounded ml-auto transition-all duration-500"
                            style={{ width: `${absPct}%` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Explanatory note */}
              <div className="p-3 bg-neutral-900/80 border border-neutral-800 rounded text-xs text-neutral-300 font-mono-num">
                💡 <span className="text-amber-400 font-bold">Investigator Note:</span> Exact <TermsTooltip term="Shapley values" /> satisfy the mathematical Efficiency property. You can click directly on any bar in the waterfall to test it as your deduction hypothesis!
              </div>
            </div>
          )}

          {/* TAB 2: LIME Panel */}
          {activeTab === 'lime' && (
            <div className="p-6 bg-[#181a20] border border-neutral-800 rounded-lg shadow-xl space-y-5">
              <div className="flex items-center justify-between text-xs font-mono-num border-b border-neutral-800 pb-3">
                <span className="text-neutral-400">Local Surrogate Fit (R²): <span className="text-amber-400 font-bold">{limeResult.r2Score}</span></span>
                <span className="text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>500 Perturbations Sampled</span>
                </span>
              </div>

              {/* LIME Bar Chart */}
              <div className="space-y-3">
                {limeResult.weights.map((w) => {
                  const isPositive = w.direction === 'positive';
                  const absPct = Math.min(100, Math.abs(w.weight) * 300);

                  return (
                    <div
                      key={w.feature}
                      onClick={() => handleTestDeduction(w.feature)}
                      className="p-2.5 rounded bg-neutral-900/60 border border-neutral-800 hover:border-neutral-700 cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-typewriter font-bold text-neutral-200">
                          {w.label}
                        </span>
                        <span className={`font-mono-num font-bold ${isPositive ? 'text-teal-400' : 'text-rose-400'}`}>
                          {isPositive ? `+${w.weight.toFixed(3)}` : w.weight.toFixed(3)}
                        </span>
                      </div>
                      <div className="w-full bg-neutral-800 h-3 rounded overflow-hidden flex">
                        {isPositive ? (
                          <div
                            className="bg-teal-500 h-full rounded"
                            style={{ width: `${absPct}%` }}
                          />
                        ) : (
                          <div
                            className="bg-rose-500 h-full rounded ml-auto"
                            style={{ width: `${absPct}%` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Agreement Banner */}
              <div className="p-4 bg-amber-950/20 border border-amber-900/50 rounded-lg flex items-center gap-3">
                <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
                <div className="text-xs">
                  <span className="font-typewriter font-bold text-amber-300 block">
                    Forensic Consensus: Local Linear Surrogate
                  </span>
                  <p className="text-neutral-300 font-sans mt-0.5">
                    {limeResult.explanationText} By perturbing 500 instances around {applicant.name}, LIME constructs a faithful interpretable linear model explaining how small variations alter this decision.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
