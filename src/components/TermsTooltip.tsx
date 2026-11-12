import React, { useState } from 'react';

export const GLOSSARY: Record<string, string> = {
  'SHAP': 'SHAP calculates the exact dollar-for-dollar or point-for-point contribution of every feature to the final AI decision using game theory.',
  'Shapley values': 'Fair payouts from cooperative game theory that explain exactly how much credit or blame each feature deserves.',
  'LIME': 'LIME tests 500 slight tweaks around an applicant to build a simple, local linear approximation of the complex AI model.',
  'disparate impact': 'A legal fairness metric measuring whether a protected group is approved at least 80% as often as the most favored group.',
  '80% rule': 'The EEOC benchmark stating that an unfavored group approval rate must be at least 80% (4/5ths) of the favored group rate.',
  'Four-Fifths Rule': 'A federal guideline: if Group B approval rate divided by Group A approval rate is below 0.80, the system exhibits adverse impact.',
  'proxy': 'A seemingly innocent variable (like zip code) that secretly acts as a substitute for a sensitive trait (like race or demographic group).',
  'counterfactual': 'A "what-if" scenario showing the smallest change to an applicant that would flip the AI decision from rejected to approved.',
  'PDP': 'Partial Dependence Plot: graphs how changing a single feature across all applicants changes the average predicted approval rate.',
  'ICE': 'Individual Conditional Expectation: plots the prediction path for individual people rather than just the population average.',
  'feature importance': 'A global measurement of how much the model depends on each feature by randomly shuffling it and checking the performance drop.',
  'statistical parity': 'The condition where all demographic groups receive the exact same overall approval rate, regardless of qualifications.',
  'equal opportunity': 'Fairness requirement that people who would actually repay loans have an equal chance of approval regardless of their demographic group.',
  'true positive rate': 'The fraction of truly creditworthy applicants who correctly receive loan approvals.',
  'false positive rate': 'The fraction of applicants who would default but were mistakenly approved.',
  'reweighing': 'A fairness pre-processing technique that gives higher importance to underrepresented qualified applicants before training.',
  'threshold adjustment': 'A post-processing fairness method that sets distinct cutoff scores per group to equalize true positive rates.',
  'impossibility theorem': 'Kleinberg\'s mathematical proof that equal approval rates, equal true positive rates, and equal calibration cannot all hold at once if base rates differ.',
  'fairness through unawareness': 'The naive belief that simply hiding protected attributes makes an AI unbiased, ignoring correlations and proxy variables.',
  'redlining': 'The historical discriminatory practice of denying loans or charging higher rates to residents in specific geographical neighborhoods.',
};

interface TermsTooltipProps {
  term: keyof typeof GLOSSARY | string;
  children?: React.ReactNode;
}

export const TermsTooltip: React.FC<TermsTooltipProps> = ({ term, children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const definition = GLOSSARY[term] || GLOSSARY[term.toLowerCase()] || 'A key machine learning fairness or explainability concept.';

  return (
    <span
      className="relative inline-block cursor-help group"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      onClick={() => setIsOpen(!isOpen)}
    >
      <span className="border-b-2 border-dotted border-amber-400 text-amber-200 group-hover:text-amber-100 transition-colors">
        {children || term}
      </span>

      {isOpen && (
        <span
          className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 p-3 bg-neutral-900 border border-amber-600/40 text-neutral-200 text-xs rounded shadow-2xl backdrop-blur-md pointer-events-none animate-in fade-in zoom-in-95 duration-150"
        >
          <span className="block font-typewriter text-amber-400 text-xs mb-1 uppercase tracking-wide">
            [Investigator's Glossary: {term}]
          </span>
          <span className="block leading-relaxed">{definition}</span>
          <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-neutral-900" />
        </span>
      )}
    </span>
  );
};
