import React from 'react';
import { X, Award, CheckCircle2 } from 'lucide-react';
import { sound } from '../utils/sound';

interface CorkboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  unlockedClues: boolean[]; // [clue1, clue2, clue3, clue4]
}

export const CorkboardModal: React.FC<CorkboardModalProps> = ({
  isOpen,
  onClose,
  unlockedClues,
}) => {
  if (!isOpen) return null;

  const clues = [
    {
      id: 1,
      badge: 'CLUE #1: LOCAL EXPLANATION',
      title: 'Fatal Factor Unmasked',
      desc: 'SHAP game-theoretic coalitions & LIME local surrogates pinpointed the decisive negative feature dragging the applicant below the 0.50 cutoff.',
      unlocked: unlockedClues[0],
      coords: { x: '18%', y: '26%' },
    },
    {
      id: 2,
      badge: 'CLUE #2: SYSTEMIC BIAS',
      title: 'Fails the 80% Rule',
      desc: 'Systemic audit of all 2,000 cases revealed severe Disparate Impact (~0.61). Group B approval rate is suppressed far below Group A.',
      unlocked: unlockedClues[1],
      coords: { x: '50%', y: '22%' },
    },
    {
      id: 3,
      badge: 'CLUE #3: THE SMOKING GUN',
      title: 'Counterfactual Verified',
      desc: 'Hypothesis testing isolated the smoking gun counterfactual that flips rejection into approval, exposing unfair proxy dependencies.',
      unlocked: unlockedClues[2],
      coords: { x: '82%', y: '30%' },
    },
    {
      id: 4,
      badge: 'CASE CLOSED: MITIGATION',
      title: 'Fairness Restored',
      desc: 'Bias mitigation (reweighing/threshold calibration) achieved Disparate Impact > 0.85 without destroying model utility.',
      unlocked: unlockedClues[3],
      coords: { x: '50%', y: '74%' },
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div className="relative w-full max-w-5xl h-[85vh] corkboard-pattern border-8 border-[#3b2d1f] rounded-xl shadow-[0_25px_60px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col">
        {/* Wooden frame header */}
        <div className="bg-[#2c1d11] px-6 py-3 border-b-4 border-[#1e130a] flex items-center justify-between text-amber-200">
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-red-600 shadow-[0_0_8px_#ff0000]" />
            <h2 className="font-typewriter text-xl tracking-wider uppercase font-bold text-amber-100">
              Evidence Corkboard: TrustBank Investigation
            </h2>
          </div>
          <button
            onClick={() => {
              sound.playPushpin();
              onClose();
            }}
            className="p-1.5 hover:bg-white/10 rounded-full text-neutral-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Board Canvas with Red Strings */}
        <div className="relative flex-1 p-6 overflow-hidden select-none">
          {/* SVG Canvas for connecting Red Strings */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
            {/* Clue 1 to Clue 2 */}
            {unlockedClues[0] && unlockedClues[1] && (
              <line
                x1="22%"
                y1="34%"
                x2="50%"
                y2="30%"
                stroke="#C0392B"
                strokeWidth="3"
                strokeDasharray="4 2"
                className="filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
              />
            )}
            {/* Clue 2 to Clue 3 */}
            {unlockedClues[1] && unlockedClues[2] && (
              <line
                x1="50%"
                y1="30%"
                x2="78%"
                y2="36%"
                stroke="#C0392B"
                strokeWidth="3"
                strokeDasharray="4 2"
                className="filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
              />
            )}
            {/* Clue 1 to Clue 3 direct tie */}
            {unlockedClues[0] && unlockedClues[2] && (
              <path
                d="M 220 230 Q 500 130 780 240"
                stroke="#962d22"
                strokeWidth="2"
                fill="none"
                opacity="0.8"
                className="filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
              />
            )}
            {/* Center link to Clue 4 */}
            {unlockedClues[2] && unlockedClues[3] && (
              <line
                x1="78%"
                y1="36%"
                x2="50%"
                y2="70%"
                stroke="#C0392B"
                strokeWidth="3"
                className="filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
              />
            )}
            {unlockedClues[0] && unlockedClues[3] && (
              <line
                x1="22%"
                y1="34%"
                x2="50%"
                y2="70%"
                stroke="#C0392B"
                strokeWidth="3"
                className="filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
              />
            )}
          </svg>

          {/* Evidence Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-20">
            {clues.slice(0, 3).map((clue) => (
              <div
                key={clue.id}
                className={`relative p-5 rounded-sm manila-card transition-all duration-300 transform ${
                  clue.unlocked
                    ? 'rotate-[-1deg] opacity-100 hover:rotate-0 hover:scale-105'
                    : 'opacity-40 grayscale rotate-0'
                }`}
              >
                {/* Pushpin */}
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 pushpin z-30" />

                <div className="font-typewriter text-[11px] font-bold text-red-800 uppercase tracking-widest mb-1.5 flex items-center justify-between">
                  <span>{clue.badge}</span>
                  {clue.unlocked && <CheckCircle2 className="w-4 h-4 text-emerald-800" />}
                </div>

                <h3 className="font-typewriter text-lg font-bold text-neutral-900 border-b border-neutral-400 pb-1 mb-2">
                  {clue.unlocked ? clue.title : 'EVIDENCE LOCKED'}
                </h3>

                <p className="font-sans text-xs text-neutral-800 leading-relaxed">
                  {clue.unlocked
                    ? clue.desc
                    : 'Solve the case investigative tasks to pin this evidence to the board.'}
                </p>

                {clue.unlocked && (
                  <div className="mt-3 pt-2 border-t border-neutral-300 flex items-center gap-1.5 text-[10px] font-mono-num text-neutral-600">
                    <span className="w-2 h-2 rounded-full bg-emerald-600" />
                    <span>VERIFIED BY FORENSIC ML AUDIT</span>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Clue 4: Final Solution Card at bottom */}
          <div className="mt-8 flex justify-center relative z-20">
            <div
              className={`max-w-md w-full p-5 rounded-sm manila-card transition-all duration-300 transform ${
                clues[3].unlocked
                  ? 'rotate-[1deg] opacity-100 hover:scale-105'
                  : 'opacity-40 grayscale'
              }`}
            >
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 pushpin z-30" />
              <div className="font-typewriter text-[11px] font-bold text-amber-900 uppercase tracking-widest mb-1.5 flex items-center justify-between">
                <span>{clues[3].badge}</span>
                {clues[3].unlocked && <Award className="w-5 h-5 text-amber-700" />}
              </div>
              <h3 className="font-typewriter text-lg font-bold text-neutral-900 border-b border-neutral-400 pb-1 mb-2">
                {clues[3].unlocked ? clues[3].title : 'CASE MITIGATION PENDING'}
              </h3>
              <p className="font-sans text-xs text-neutral-800 leading-relaxed">
                {clues[3].unlocked
                  ? clues[3].desc
                  : 'Deploy bias mitigation in Case 4 to officially close the investigation.'}
              </p>
            </div>
          </div>
        </div>

        {/* Footer instructions */}
        <div className="bg-[#1e130a] px-6 py-2.5 text-xs font-typewriter text-neutral-400 flex items-center justify-between border-t-2 border-[#150d06]">
          <span>EVIDENCE CORRELATION MAP • TRUSTBANK INVESTIGATION FILE #7702</span>
          <span>PRESS ESC OR CLICK X TO RETURN TO DESK</span>
        </div>
      </div>
    </div>
  );
};
