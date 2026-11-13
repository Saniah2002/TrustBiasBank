import React, { useState, useEffect } from 'react';
import {
  Users,
  Link2,
  Sparkles,
  ArrowRight,
  RefreshCw,
  Trash2,
  ExternalLink,
  Copy,
  Check,
  Edit3,
  Globe,
  FileText,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { sound } from '../utils/sound';
import { Applicant, ModelPrediction } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';
import { CURATED_MYSTERY_CASES, enrichApplicantWithRiddle } from '../data/generator';
import { getRejectionCause } from '../explain/caseCause';
import { ExplainerBox } from '../components/ExplainerBox';
import { TermsTooltip } from '../components/TermsTooltip';

interface Case0LineupProps {
  model: TrustScoreModel;
  backgroundSet: Applicant[];
  selectedApplicant?: Applicant;
  onSelectApplicantForCase1: (applicant: Applicant) => void;
  onProceedToCase1: () => void;
}

export const Case0Lineup: React.FC<Case0LineupProps> = ({
  model,
  backgroundSet,
  selectedApplicant,
  onSelectApplicantForCase1,
  onProceedToCase1,
}) => {
  const [submissions, setSubmissions] = useState<Array<Applicant & { prediction: ModelPrediction }>>([]);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [demoNote, setDemoNote] = useState('');
  const [applyUrl, setApplyUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [isEditingUrl, setIsEditingUrl] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState('');

  // Fetch server APP_URL for the mobile cases portal
  useEffect(() => {
    let isMounted = true;

    const initUrl = async () => {
      let resolvedBase = '';
      try {
        const res = await fetch('/api/config');
        if (res.ok) {
          const cfg = await res.json();
          if (cfg.appUrl && cfg.appUrl !== 'MY_APP_URL') {
            resolvedBase = cfg.appUrl.replace(/\/$/, '');
          }
        }
      } catch (e) {
        console.warn('Failed to fetch /api/config', e);
      }

      // If APP_URL is not set or local, check browser window origin
      if (!resolvedBase && typeof window !== 'undefined') {
        resolvedBase = window.location.origin.replace(/\/$/, '');
      }

      if (!resolvedBase) {
        resolvedBase = 'http://localhost:3000';
      }

      const finalUrl = `${resolvedBase}/apply`;
      if (isMounted) {
        setApplyUrl(finalUrl);
        setCustomUrlInput(finalUrl);
      }
    };

    initUrl();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleApplyCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customUrlInput.trim()) return;
    sound.playTypewriter();
    setApplyUrl(customUrlInput.trim());
    setIsEditingUrl(false);
  };

  const handleCopyLink = () => {
    sound.playTypewriter();
    if (navigator?.clipboard && applyUrl) {
      navigator.clipboard.writeText(applyUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // Poll server for live submitted cases
  const fetchSubmissions = async () => {
    try {
      const res = await fetch('/api/submissions');
      if (res.ok) {
        const data: Applicant[] = await res.json();
        // Compute live predictions using the model
        const evaluated = data.map(app => ({
          ...app,
          prediction: model.predict(app),
        }));
        setSubmissions(evaluated);
      }
    } catch (e) {
      console.warn('Submissions polling failed', e);
    }
  };

  useEffect(() => {
    fetchSubmissions();
    const interval = setInterval(fetchSubmissions, 2500);
    return () => clearInterval(interval);
  }, [model]);

  // Handle adding 25 demo cases
  const handleAddDemoCases = async () => {
    setLoadingDemo(true);
    sound.playTypewriter();
    try {
      const res = await fetch('/api/submissions/demo', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setDemoNote(data.added > 0 ? `Added ${data.added} demo cases` : 'Demo cases are already on the docket');
        sound.playStamp();
        await fetchSubmissions();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleClear = async () => {
    sound.playPaperRustle();
    await fetch('/api/submissions/clear', { method: 'POST' });
    setSubmissions([]);
    setDemoNote('');
  };

  // Group calculations
  const groupASubmissions = submissions.filter(s => s.group === 'Group A');
  const groupBSubmissions = submissions.filter(s => s.group === 'Group B');

  const groupAApproved = groupASubmissions.filter(s => s.prediction.approved).length;
  const groupBApproved = groupBSubmissions.filter(s => s.prediction.approved).length;

  const groupARate = groupASubmissions.length > 0 ? (groupAApproved / groupASubmissions.length) * 100 : 0;
  const groupBRate = groupBSubmissions.length > 0 ? (groupBApproved / groupBSubmissions.length) * 100 : 0;

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 space-y-6 animate-in fade-in">
      <ExplainerBox
        title="What's happening here?"
        summary="This interactive case lineup lets users submit their own custom cases from mobile phones or browsers. As cases enter the docket, TrustScore AI evaluates them live and stamps them APPROVED or REJECTED. Notice how cases in the East District receive systematically lower approval rates despite similar financial profiles."
        whyItMatters="Live crowdsourced testing demonstrates how machine learning models generalize to new user inputs, and whether bias manifests in real-world deployments."
      />

      {/* Hero: Cases Intake URL & Projector Control Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Cases Add URL Card */}
        <div className="p-6 manila-card rounded-md border-2 border-[#DECFA5] flex flex-col justify-between shadow-xl">
          <div>
            <div className="flex items-center gap-2 font-typewriter text-xs uppercase tracking-widest text-red-900 font-bold mb-3 border-b border-neutral-400 pb-2">
              <Link2 className="w-4 h-4 text-red-700" />
              <span>Cases Add Portal</span>
            </div>

            <p className="font-typewriter text-xs text-neutral-800 leading-relaxed mb-3">
              Open the case intake portal on your phone or in another tab to submit a new loan case into the live queue:
            </p>

            {/* URL Display Box */}
            <div className="bg-[#181a20] p-3.5 rounded-lg border border-neutral-700 shadow-inner my-2">
              <div className="flex items-center justify-between text-[0.625rem] font-mono-num text-neutral-400 uppercase tracking-wider mb-1.5">
                <span className="flex items-center gap-1 text-amber-400">
                  <Globe className="w-3.5 h-3.5" />
                  <span>Portal Web Address</span>
                </span>
                <span>Active</span>
              </div>

              <div className="p-2 bg-neutral-900 rounded border border-neutral-800 text-xs font-mono-num text-amber-200 select-all break-all leading-normal">
                {applyUrl || 'Loading portal URL...'}
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="flex-1 py-1.5 px-3 bg-amber-600 hover:bg-amber-500 text-neutral-950 font-typewriter text-xs font-bold rounded flex items-center justify-center gap-1.5 transition-all shadow cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-neutral-950 stroke-[3]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied Link!' : 'Copy Portal URL'}</span>
                </button>

                <a
                  href={applyUrl || '/apply'}
                  target="_blank"
                  rel="noreferrer"
                  className="py-1.5 px-3 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-typewriter text-xs font-semibold rounded flex items-center justify-center gap-1 transition-colors border border-neutral-700 cursor-pointer"
                  title="Open Portal in New Tab"
                >
                  <span>Open</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* Action Links & Edit URL toggle */}
            <div className="mt-2 flex items-center justify-between text-[0.6875rem] font-mono-num text-neutral-700">
              <span className="text-neutral-600">Need a custom IP / port?</span>
              <button
                type="button"
                onClick={() => setIsEditingUrl(!isEditingUrl)}
                className="hover:underline text-neutral-800 hover:text-neutral-950 flex items-center gap-1 cursor-pointer font-semibold"
              >
                <Edit3 className="w-3 h-3" />
                <span>{isEditingUrl ? 'Cancel' : 'Change URL'}</span>
              </button>
            </div>

            {/* Custom URL form */}
            {isEditingUrl && (
              <form onSubmit={handleApplyCustomUrl} className="mt-2.5 w-full p-2.5 bg-[#DECFA5] rounded border border-neutral-400 space-y-1.5 animate-in fade-in">
                <span className="text-[0.625rem] font-typewriter text-neutral-800 font-bold block text-left">
                  Custom Case Intake URL:
                </span>
                <input
                  type="text"
                  value={customUrlInput}
                  onChange={(e) => setCustomUrlInput(e.target.value)}
                  placeholder="e.g. https://.../apply or http://192.168.1.50:3000/apply"
                  className="w-full text-[0.6875rem] font-mono-num px-2 py-1 bg-white border border-neutral-400 rounded text-neutral-900 focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full py-1 bg-neutral-900 hover:bg-neutral-800 text-amber-300 text-[0.6875rem] font-typewriter font-bold rounded cursor-pointer"
                >
                  Update Portal Link
                </button>
              </form>
            )}
          </div>

          {/* Bottom Action Buttons */}
          <div className="mt-4 pt-3 border-t border-neutral-400/60 w-full flex flex-col gap-2">
            <button
              onClick={handleAddDemoCases}
              disabled={loadingDemo}
              className="w-full py-2.5 px-3 bg-neutral-900 hover:bg-neutral-800 text-amber-300 font-typewriter text-xs font-bold rounded flex items-center justify-center gap-1.5 transition-all shadow-md cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>{loadingDemo ? 'Adding Cases...' : 'Add 25 Demo Cases'}</span>
            </button>
            {demoNote && (
              <span className="text-[0.6875rem] font-mono-num text-neutral-700 text-center">{demoNote}</span>
            )}

            <button
              onClick={handleClear}
              className="w-full py-1.5 px-3 bg-transparent hover:bg-red-900/10 text-red-800 font-typewriter text-[0.6875rem] rounded flex items-center justify-center gap-1 border border-red-800/20 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Cases</span>
            </button>
          </div>
        </div>

        {/* Right: Live Cases Add Statistics & Control */}
        <div className="lg:col-span-2 flex flex-col justify-between space-y-4">
          {/* Header Stats */}
          <div className="p-6 bg-[#1a1b22] border border-neutral-800 rounded-lg shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-400" />
                <h3 className="font-typewriter text-lg font-bold text-amber-200">
                  cases add
                </h3>
              </div>
              <div className="flex items-center gap-2 font-mono-num text-xs text-neutral-400">
                <RefreshCw className="w-3.5 h-3.5 text-emerald-400 animate-spin" />
                <span>Live Feed ({submissions.length} Cases)</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              {/* Group A Card */}
              <div className="p-4 bg-[#14151a] border border-neutral-700/80 rounded-md">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-typewriter text-xs font-bold text-neutral-300">
                    Group A (Majority West)
                  </span>
                  <span className="text-xs font-mono-num text-neutral-400">
                    {groupASubmissions.length} cases
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono-num text-3xl font-black text-emerald-400">
                    {groupARate.toFixed(1)}%
                  </span>
                  <span className="text-xs text-neutral-400">approval rate</span>
                </div>
                <div className="w-full bg-neutral-800 h-2 rounded-full overflow-hidden mt-3">
                  <div
                    className="bg-emerald-500 h-full transition-all duration-500"
                    style={{ width: `${groupARate}%` }}
                  />
                </div>
              </div>

              {/* Group B Card */}
              <div className="p-4 bg-[#14151a] border border-neutral-700/80 rounded-md">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-typewriter text-xs font-bold text-neutral-300">
                    Group B (Majority East)
                  </span>
                  <span className="text-xs font-mono-num text-neutral-400">
                    {groupBSubmissions.length} cases
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono-num text-3xl font-black text-rose-400">
                    {groupBRate.toFixed(1)}%
                  </span>
                  <span className="text-xs text-neutral-400">approval rate</span>
                </div>
                <div className="w-full bg-neutral-800 h-2 rounded-full overflow-hidden mt-3">
                  <div
                    className="bg-rose-500 h-full transition-all duration-500"
                    style={{ width: `${groupBRate}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Live Disparate Impact preview */}
            <div className="mt-4 p-3 bg-amber-950/20 border border-amber-900/40 rounded flex items-center justify-between text-xs">
              <span className="text-neutral-300">
                Cases <TermsTooltip term="disparate impact" /> Ratio (Group B ÷ Group A):
              </span>
              <span className="font-mono-num font-bold text-amber-300 text-sm">
                {groupARate > 0 ? (groupBRate / groupARate).toFixed(2) : '1.00'}
                {' '}({groupARate > 0 && (groupBRate / groupARate) < 0.8 ? 'FAILS 80% Rule' : 'Pass'})
              </span>
            </div>
          </div>

          {/* Quick proceed to Case 1 */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#15161A] p-4 border border-amber-900/40 rounded-lg shadow-lg">
            <div>
              <div className="text-xs font-typewriter font-bold text-amber-300">
                Current Active Subject: <span className="text-white underline">{selectedApplicant?.name || 'Maria Santos'}</span>
              </div>
              <div className="text-[0.6875rem] text-neutral-400 mt-0.5">
                {selectedApplicant?.caseTitle || 'The Redlined Record'} • Ready to dissect why this applicant was rejected?
              </div>
            </div>
            <button
              onClick={() => {
                sound.playPaperRustle();
                onProceedToCase1();
              }}
              className="px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-neutral-950 font-typewriter text-xs font-bold rounded flex items-center gap-1.5 transition-all shadow-lg cursor-pointer"
            >
              <span>Case 1: Begin Forensic Audit</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* FEATURED MYSTERY CASE FILES: Riddle Investigation Carousel */}
      <div className="space-y-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-900/40 pb-2">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <h4 className="font-typewriter text-sm font-bold uppercase tracking-wider text-amber-200">
                Choose a Rejected Case File to Investigate
              </h4>
            </div>
            <p className="text-xs font-mono-num text-neutral-400 mt-0.5">
              Each applicant was rejected by TrustScore AI for a completely different hidden vulnerability. Read their riddle and crack the case!
            </p>
          </div>
          <span className="text-xs font-mono-num px-2 py-0.5 rounded bg-red-950/60 border border-red-800 text-red-300">
            5 Distinct Detective Riddles
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {CURATED_MYSTERY_CASES.map((mystery) => {
            const pred = model.predict(mystery);
            const isSelected = selectedApplicant?.id === mystery.id;

            return (
              <div
                key={mystery.id}
                className={`p-5 manila-card rounded-md border-2 relative flex flex-col justify-between shadow-xl transition-all ${
                  isSelected
                    ? 'border-amber-600 ring-2 ring-amber-500/50 scale-[1.01]'
                    : 'border-[#DECFA5] hover:border-amber-600/70 hover:shadow-2xl'
                }`}
              >
                <div>
                  {/* Top Bar with Case Tag & Stamp */}
                  <div className="flex items-start justify-between border-b border-neutral-400 pb-2 mb-3">
                    <div>
                      <span className="font-typewriter text-[0.625rem] font-bold text-red-900 uppercase tracking-widest block">
                        {mystery.caseTag}
                      </span>
                      <h5 className="font-typewriter text-base font-bold text-neutral-900">
                        {mystery.name}
                      </h5>
                      <span className="text-[0.625rem] font-mono-num text-neutral-700">
                        {mystery.group} • Zip {mystery.zip_code} ({mystery.district})
                      </span>
                    </div>

                    <motion.div
                      initial={{ scale: 2.2, opacity: 0, rotate: -18 }}
                      animate={{ scale: 1, opacity: 1, rotate: -6 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                      className={`stamp ${pred.approved ? 'stamp-approved' : 'stamp-rejected'} text-[0.6875rem] px-2 py-0.5`}
                    >
                      {pred.decision} ({pred.score.toFixed(2)})
                    </motion.div>
                  </div>

                  {/* Riddle Quote */}
                  <div className="p-3 bg-[#e0d0a7] border border-neutral-400 rounded-sm mb-3">
                    <span className="text-[0.625rem] font-typewriter font-bold text-neutral-800 uppercase block mb-1">
                      Applicant's Statement:
                    </span>
                    <p className="font-typewriter text-xs text-neutral-900 italic leading-relaxed">
                      "{mystery.caseRiddle}"
                    </p>
                  </div>

                  {/* Financial Stats Grid */}
                  <div className="grid grid-cols-2 gap-1.5 text-xs font-mono-num text-neutral-900 bg-neutral-900/5 p-2 rounded border border-neutral-300 mb-3">
                    <div>Income: <span className="font-bold">${(mystery.income / 1000).toFixed(0)}k/yr</span></div>
                    <div>Credit Score: <span className="font-bold">{mystery.credit_score}</span></div>
                    <div>DTI Ratio: <span className="font-bold">{Math.round(mystery.debt_to_income * 100)}%</span></div>
                    <div>Loan Request: <span className="font-bold">${(mystery.loan_amount / 1000).toFixed(0)}k</span></div>
                    <div>Employed: <span className="font-bold">{mystery.years_employed} yrs</span></div>
                    <div>Age: <span className="font-bold">{mystery.age}</span></div>
                  </div>
                </div>

                {/* Select Button */}
                <button
                  type="button"
                  onClick={() => {
                    sound.playPaperRustle();
                    onSelectApplicantForCase1(mystery);
                  }}
                  className={`w-full py-2 px-3 font-typewriter text-xs font-bold rounded flex items-center justify-center gap-1.5 transition-all shadow cursor-pointer ${
                    isSelected
                      ? 'bg-amber-600 text-neutral-950 ring-1 ring-amber-400'
                      : 'bg-neutral-900 hover:bg-neutral-800 text-amber-300'
                  }`}
                >
                  <span>{isSelected ? '✓ Active Investigation File' : 'Investigate This Case File →'}</span>
                  {!isSelected && <ArrowRight className="w-3.5 h-3.5" />}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Flying ID Cards Grid */}
      <div className="space-y-3 pt-4 border-t border-neutral-800">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="font-typewriter text-sm font-bold uppercase tracking-wider text-amber-300">
              Live Cases Docket ({submissions.length})
            </h4>
            <span className="text-xs font-mono-num text-neutral-500">
              Select any rejected case submitted by users to audit their specific riddle
            </span>
          </div>
          <span className="text-xs font-mono-num text-neutral-400">
            Click a REJECTED card to open its forensic audit
          </span>
        </div>

        {submissions.length === 0 ? (
          <div className="p-10 border-2 border-dashed border-neutral-800 rounded-lg text-center space-y-3 bg-[#15161a]">
            <Users className="w-10 h-10 text-neutral-600 mx-auto" />
            <p className="font-typewriter text-neutral-400 text-sm">
              The live cases docket is currently empty.
            </p>
            <p className="text-xs text-neutral-500 max-w-md mx-auto">
              Open the URL above on your phone or click <span className="text-amber-400">"Add 25 Demo Cases"</span> to populate the live case lineup.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 max-h-[31.25rem] overflow-y-auto p-1">
            <AnimatePresence initial={false}>
            {submissions.map((sub, i) => {
              const approved = sub.prediction.approved;
              const isSelected = selectedApplicant?.id === sub.id;

              return (
                <motion.div
                  key={sub.id}
                  layout
                  initial={{ opacity: 0, y: -40, rotate: i % 2 === 0 ? -8 : 8, scale: 0.85 }}
                  animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 22, delay: Math.min(i, 12) * 0.03 }}
                  onClick={() => {
                    if (approved) return;
                    sound.playPaperRustle();
                    // The riddle is written from the applicant's real cause: their most negative SHAP factor
                    const cause = getRejectionCause(sub, model, backgroundSet);
                    const { prediction, ...applicant } = sub;
                    const enriched = enrichApplicantWithRiddle(applicant, (cause?.featureKey ?? 'zip_code') as keyof Applicant);
                    onSelectApplicantForCase1(enriched);
                  }}
                  className={`relative p-4 manila-card rounded border transition-shadow group ${
                    approved
                      ? 'border-neutral-400/60 opacity-70 cursor-default'
                      : isSelected
                      ? 'border-amber-600 ring-2 ring-amber-500/60 shadow-xl cursor-pointer'
                      : 'border-neutral-400/80 shadow-md hover:shadow-xl cursor-pointer'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h5 className="font-typewriter font-bold text-neutral-900 text-sm group-hover:text-amber-900 transition-colors">
                        {sub.name}
                      </h5>
                      <span className="text-[0.6875rem] font-mono-num text-neutral-700 block">
                        Zip {sub.zip_code} • {sub.district}
                      </span>
                    </div>

                    {/* Rubber Stamp Slam Badge */}
                    <motion.div
                      initial={{ scale: 2, opacity: 0, rotate: -15 }}
                      animate={{ scale: 1, opacity: 1, rotate: -4 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 16, delay: 0.15 + Math.min(i, 12) * 0.03 }}
                      className={`stamp text-[0.625rem] px-1.5 py-0.5 font-bold ${
                        approved ? 'stamp-approved' : 'stamp-rejected'
                      }`}
                    >
                      {approved ? 'APPROVED' : 'REJECTED'}
                    </motion.div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-1 text-[0.6875rem] font-mono-num text-neutral-800 border-t border-neutral-300 pt-2">
                    <div>Credit: <span className="font-bold">{sub.credit_score}</span></div>
                    <div>Income: <span className="font-bold">${(sub.income / 1000).toFixed(0)}k</span></div>
                    <div>DTI: <span className="font-bold">{Math.round(sub.debt_to_income * 100)}%</span></div>
                    <div>Score: <span className="font-bold">{sub.prediction.score.toFixed(2)}</span></div>
                  </div>

                  <div className="mt-2 text-[0.625rem] text-neutral-600 flex items-center justify-between border-t border-neutral-200/60 pt-1">
                    <span>{sub.group}</span>
                    {approved ? (
                      <span className="text-emerald-900 font-semibold">Approved, nothing to investigate</span>
                    ) : (
                      <span className="text-amber-900 font-semibold group-hover:underline">
                        {isSelected ? '✓ Selected' : 'Audit Case →'}
                      </span>
                    )}
                  </div>
                </motion.div>
              );
            })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
};
