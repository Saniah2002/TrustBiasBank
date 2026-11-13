import React, { useState } from 'react';
import { FolderOpen, ArrowRight, BookOpen, AlertTriangle } from 'lucide-react';
import { sound } from '../utils/sound';
import { ExplainerBox } from '../components/ExplainerBox';

interface IntroScreenProps {
  onStartGame: () => void;
  onOpenHowToPlay: () => void;
}

export const IntroScreen: React.FC<IntroScreenProps> = ({
  onStartGame,
  onOpenHowToPlay,
}) => {
  const [stampRevealed, setStampRevealed] = useState(false);

  const handleOpenCase = () => {
    sound.playStamp();
    setStampRevealed(true);
    setTimeout(() => {
      sound.playPaperRustle();
      onStartGame();
    }, 700);
  };

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-8 animate-in fade-in duration-300">
      <ExplainerBox
        title="Mission Briefing: AI Bias Investigation"
        summary="A loan applicant named Maria believes TrustBank's automated AI underwriting system denied her loan unfairly. You have been brought in as the Lead Forensic AI Investigator to audit the model, analyze its decision mechanisms, and present your findings to the university board."
        whyItMatters="Algorithmic lending systems make life-altering decisions for millions of people. Understanding when and why an AI inherits human prejudice is crucial to building responsible technology."
      />

      {/* Noir Desk Layout */}
      <div className="relative p-6 sm:p-10 manila-card rounded-md shadow-2xl border-4 border-[#c7b78f]">
        {/* Paper clip and confidential stamp */}
        <div className="absolute -top-3 left-8 w-6 h-12 border-2 border-neutral-600 rounded-full z-20 pointer-events-none" />
        <div className="flex items-center justify-between border-b-2 border-neutral-800/20 pb-4 mb-6">
          <div>
            <span className="font-typewriter text-xs uppercase tracking-widest text-red-800 font-bold block">
              CONFIDENTIAL INTAKE MEMO • FILE #2026-XAI
            </span>
            <span className="font-mono-num text-[0.6875rem] text-neutral-600">
              RECEIVED: OCTOBER 14, 2026 • BUREAU OF ETHICAL ALGORITHMS
            </span>
          </div>

          <div className="stamp stamp-rejected text-xs px-2 py-0.5 opacity-80 rotate-[-4deg]">
            URGENT
          </div>
        </div>

        {/* The Letter */}
        <div className="space-y-4 my-8 font-typewriter text-neutral-900 leading-relaxed max-w-2xl text-base sm:text-lg">
          <p className="text-neutral-700 italic">"Dear Investigator,</p>
          <p>
            TrustBank's new <span className="font-bold">TrustScore AI</span> keeps rejecting people like me.
            I have a <span className="font-bold underline">712 credit score</span>, steady employment, and low debt.
            My friend across town in the West District was approved instantly with worse numbers.
          </p>
          <p className="font-bold text-red-900">
            Why does the machine say I'm not worthy? Is the algorithm broken... or biased?
          </p>
          <p className="text-right pt-4 text-neutral-800 font-semibold">
            — Maria Santos<br />
            <span className="text-xs font-mono-num font-normal text-neutral-600">
              Resident of Zip Code 60602 (East District)
            </span>
          </p>
        </div>

        {/* Animated Stamp upon clicking */}
        {stampRevealed && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none animate-in zoom-in-50 duration-200">
            <div className="stamp stamp-rejected text-3xl sm:text-5xl font-black px-6 py-3 rotate-[-12deg] shadow-2xl">
              INVESTIGATION OPENED
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="pt-6 border-t-2 border-neutral-800/20 flex flex-wrap items-center justify-between gap-4">
          <button
            onClick={onOpenHowToPlay}
            className="flex items-center gap-2 px-4 py-2.5 rounded bg-neutral-900/10 hover:bg-neutral-900/20 text-neutral-800 font-typewriter text-xs font-bold transition-all border border-neutral-700/30 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-amber-700" />
            <span>Review Investigation Field Guide (3 Steps)</span>
          </button>

          <button
            onClick={handleOpenCase}
            className="flex items-center gap-2.5 px-6 py-3 rounded bg-[#C0392B] hover:bg-[#A93226] text-white font-typewriter text-sm font-bold tracking-wider transition-all shadow-xl hover:scale-102 cursor-pointer"
          >
            <FolderOpen className="w-5 h-5" />
            <span>OPEN THE CASE FILE</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 3 Step Investigation Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
        <div className="p-4 bg-[#1b1d23] border border-neutral-800 rounded-lg">
          <div className="font-mono-num text-xs text-amber-400 font-bold mb-1">
            STEP 1: LOCAL EXPLAINABILITY
          </div>
          <h4 className="font-typewriter text-neutral-200 font-bold mb-2">
            Why Maria Was Denied
          </h4>
          <p className="text-neutral-400 text-xs font-sans leading-relaxed">
            Run exact Shapley values (SHAP) and local linear perturbations (LIME) to measure each feature’s dollar-for-dollar influence.
          </p>
        </div>

        <div className="p-4 bg-[#1b1d23] border border-neutral-800 rounded-lg">
          <div className="font-mono-num text-xs text-amber-400 font-bold mb-1">
            STEP 2: SYSTEMIC FAIRNESS
          </div>
          <h4 className="font-typewriter text-neutral-200 font-bold mb-2">
            Audit the 80% Rule
          </h4>
          <p className="text-neutral-400 text-xs font-sans leading-relaxed">
            Evaluate Disparate Impact and Equal Opportunity on held-out test applicants to show whether a denial is an isolated fluke or institutional bias.
          </p>
        </div>

        <div className="p-4 bg-[#1b1d23] border border-neutral-800 rounded-lg">
          <div className="font-mono-num text-xs text-amber-400 font-bold mb-1">
            STEP 3: MITIGATION & VERDICT
          </div>
          <h4 className="font-typewriter text-neutral-200 font-bold mb-2">
            Fix the AI & Publish Report
          </h4>
          <p className="text-neutral-400 text-xs font-sans leading-relaxed">
            Expose geographical proxies, test 3 live mitigation algorithms, see who they really help, and compile the official AI Ethics dossier with Watson.
          </p>
        </div>
      </div>
    </div>
  );
};
