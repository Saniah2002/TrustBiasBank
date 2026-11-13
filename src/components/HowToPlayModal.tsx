import React from 'react';
import { X, BookOpen, Compass, Search, Scale, Wrench } from 'lucide-react';
import { sound } from '../utils/sound';

interface HowToPlayModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div className="relative w-full max-w-2xl manila-card rounded-md border-4 border-[#c7b78f] shadow-2xl p-6 sm:p-8 text-neutral-900">
        <div className="flex items-center justify-between border-b-2 border-neutral-400 pb-3 mb-5">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-amber-800" />
            <h2 className="font-typewriter text-lg font-bold text-neutral-900 uppercase tracking-wider">
              Forensic Investigator Field Guide
            </h2>
          </div>
          <button
            onClick={() => {
              sound.playPushpin();
              onClose();
            }}
            className="p-1.5 hover:bg-neutral-800/10 rounded-full text-neutral-700 hover:text-neutral-900 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs font-sans text-neutral-800 leading-relaxed">
          <p className="font-typewriter text-sm font-semibold text-neutral-900">
            Welcome to the AI Forensics Division. Your mission: pick a rejected applicant (one of the five case files or a live submission), find the real reason TrustBank’s AI turned them down, test whether the model is biased, and fix it.
          </p>

          <div className="space-y-3 pt-2">
            <div className="flex items-start gap-3 p-3 bg-[#DECFA5]/60 rounded border border-neutral-400">
              <div className="p-2 rounded bg-amber-900/10 text-amber-900 font-bold font-typewriter shrink-0">
                01
              </div>
              <div>
                <h4 className="font-typewriter font-bold text-neutral-900 text-xs">
                  Inspect Local Attribution (Case 1)
                </h4>
                <p className="mt-0.5">
                  Use SHAP (exact Shapley game theory) and LIME (local linear perturbations) to break your applicant’s score down feature by feature. Pick the feature with the biggest negative push to secure Badge #1.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 bg-[#DECFA5]/60 rounded border border-neutral-400">
              <div className="p-2 rounded bg-amber-900/10 text-amber-900 font-bold font-typewriter shrink-0">
                02
              </div>
              <div>
                <h4 className="font-typewriter font-bold text-neutral-900 text-xs">
                  Audit Systemic Disparate Impact (Case 2)
                </h4>
                <p className="mt-0.5">
                  Check whether the whole model passes the 80% Rule (Four-Fifths) on the held-out test applicants. Pin Clue #2 to show whether your applicant’s denial is part of a wider pattern.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 bg-[#DECFA5]/60 rounded border border-neutral-400">
              <div className="p-2 rounded bg-amber-900/10 text-amber-900 font-bold font-typewriter shrink-0">
                03
              </div>
              <div>
                <h4 className="font-typewriter font-bold text-neutral-900 text-xs">
                  Expose Proxies & Deploy Mitigations (Case 3 & 4)
                </h4>
                <p className="mt-0.5">
                  Test what-if changes to find the one that targets the hidden cause and flips the decision, then choose one of 3 bias fixes (Drop Zip, Reweighing, Group Thresholds) and publish your final dossier.
                </p>
              </div>
            </div>
          </div>

          <div className="p-3 bg-amber-950/15 border border-amber-900/30 rounded text-[0.6875rem] font-mono-num text-amber-950 flex items-center justify-between">
            <span>💡 Need a clue? Click "Ask Watson" anytime for a quick forensic partner explanation!</span>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t-2 border-neutral-400 flex justify-end">
          <button
            onClick={() => {
              sound.playTypewriter();
              onClose();
            }}
            className="px-5 py-2 bg-neutral-900 hover:bg-neutral-800 text-amber-300 font-typewriter text-xs font-bold rounded shadow transition-all cursor-pointer"
          >
            I'm Ready — Open the Dossier
          </button>
        </div>
      </div>
    </div>
  );
};
