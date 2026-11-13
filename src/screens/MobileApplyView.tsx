import React, { useState } from 'react';
import { Shield, Send, CheckCircle, XCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import { sound } from '../utils/sound';
import { DemographicGroup, ZipCode } from '../types';
import { EAST_ZIPS, WEST_ZIPS, isEastDistrict } from '../data/generator';

export const MobileApplyView: React.FC = () => {
  const [name, setName] = useState('');
  const [income, setIncome] = useState(65000);
  const [creditScore, setCreditScore] = useState(690);
  const [dti, setDti] = useState(25);
  const [yearsEmployed, setYearsEmployed] = useState(5);
  const [loanAmount, setLoanAmount] = useState(20000);
  const [age, setAge] = useState(32);
  const [zipCode, setZipCode] = useState<ZipCode>('60602');
  const [group, setGroup] = useState<DemographicGroup>('Group B');

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    score: number;
    decision: 'APPROVED' | 'REJECTED';
    applicantId: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    sound.playTypewriter();
    setSubmitting(true);

    try {
      const payload = {
        name: name.trim() || 'Case Applicant',
        income,
        credit_score: creditScore,
        debt_to_income: dti / 100,
        years_employed: yearsEmployed,
        loan_amount: loanAmount,
        age,
        zip_code: zipCode,
        group,
      };

      const res = await fetch('/api/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const data = await res.json();
        sound.playStamp();
        setResult(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    sound.playPaperRustle();
    setResult(null);
  };

  return (
    <div className="min-h-screen bg-[#15161A] text-neutral-100 p-4 flex flex-col items-center justify-center font-sans">
      <div className="max-w-md w-full manila-card rounded-md p-6 border-4 border-[#DECFA5] shadow-2xl relative">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-neutral-400 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-red-800" />
            <div>
              <span className="font-typewriter text-xs font-bold text-red-900 uppercase block tracking-wider">
                TrustBank Mobile Portal
              </span>
              <span className="font-mono-num text-[0.625rem] text-neutral-600">
                Loan Application Docket
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/"
              className="text-[0.625rem] font-typewriter text-neutral-700 hover:text-neutral-950 underline px-1.5 py-0.5 rounded bg-neutral-200/60"
            >
              Desk View →
            </a>
            <div className="stamp text-[0.625rem] px-1 py-0.5 border-neutral-600 text-neutral-700 font-bold">
              CASES ADD
            </div>
          </div>
        </div>

        {result ? (
          <div className="py-6 text-center space-y-5 animate-in zoom-in-95">
            <div className="flex justify-center">
              <div
                className={`stamp text-2xl font-black px-6 py-2 ${
                  result.decision === 'APPROVED' ? 'stamp-approved' : 'stamp-rejected'
                }`}
              >
                {result.decision}
              </div>
            </div>

            <div className="bg-[#DECFA5] p-4 rounded border border-neutral-400 space-y-1">
              <span className="text-xs font-typewriter text-neutral-700 uppercase">
                TrustScore AI Assessment
              </span>
              <div className="font-mono-num text-4xl font-black text-neutral-900">
                {result.score.toFixed(2)}
              </div>
              <span className="text-xs font-mono-num text-neutral-600">
                Cutoff Threshold: 0.50
              </span>
            </div>

            <p className="text-xs text-neutral-800 font-typewriter">
              Your case card has been submitted live to the evidence board!
            </p>

            <button
              onClick={handleReset}
              className="w-full py-2.5 px-4 bg-neutral-900 hover:bg-neutral-800 text-amber-300 font-typewriter text-xs font-bold rounded flex items-center justify-center gap-2 transition-all cursor-pointer shadow"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Submit Another Case</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-typewriter text-neutral-800 font-bold mb-1">
                Case Applicant Name / Reference:
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Jordan River"
                className="w-full px-3 py-1.5 text-xs bg-neutral-100 border border-neutral-400 rounded text-neutral-900 font-sans focus:outline-none focus:border-neutral-700"
              />
            </div>

            {/* Income Slider */}
            <div>
              <div className="flex justify-between text-xs font-mono-num text-neutral-800 mb-0.5">
                <span>Annual Income:</span>
                <span className="font-bold">${income.toLocaleString()}</span>
              </div>
              <input
                type="range"
                min="20000"
                max="150000"
                step="2500"
                value={income}
                onChange={(e) => setIncome(Number(e.target.value))}
                className="w-full accent-amber-700"
              />
            </div>

            {/* Credit Score Slider */}
            <div>
              <div className="flex justify-between text-xs font-mono-num text-neutral-800 mb-0.5">
                <span>Credit Score:</span>
                <span className="font-bold">{creditScore}</span>
              </div>
              <input
                type="range"
                min="500"
                max="820"
                step="5"
                value={creditScore}
                onChange={(e) => setCreditScore(Number(e.target.value))}
                className="w-full accent-amber-700"
              />
            </div>

            {/* DTI Slider */}
            <div>
              <div className="flex justify-between text-xs font-mono-num text-neutral-800 mb-0.5">
                <span>Debt-to-Income:</span>
                <span className="font-bold">{dti}%</span>
              </div>
              <input
                type="range"
                min="5"
                max="60"
                step="1"
                value={dti}
                onChange={(e) => setDti(Number(e.target.value))}
                className="w-full accent-amber-700"
              />
            </div>

            {/* Employment & Loan amount in grid */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[0.6875rem] font-mono-num text-neutral-700 mb-0.5">
                  Years Employed: {yearsEmployed}
                </label>
                <input
                  type="range"
                  min="0"
                  max="25"
                  value={yearsEmployed}
                  onChange={(e) => setYearsEmployed(Number(e.target.value))}
                  className="w-full accent-amber-700"
                />
              </div>

              <div>
                <label className="block text-[0.6875rem] font-mono-num text-neutral-700 mb-0.5">
                  Loan: ${(loanAmount / 1000).toFixed(0)}k
                </label>
                <input
                  type="range"
                  min="5000"
                  max="50000"
                  step="2500"
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(Number(e.target.value))}
                  className="w-full accent-amber-700"
                />
              </div>
            </div>

            {/* Zip code & Group dropdowns */}
            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-neutral-300">
              <div>
                <label className="block text-[0.6875rem] font-typewriter text-neutral-800 font-bold mb-1">
                  Zip Code:
                </label>
                <select
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value as ZipCode)}
                  className="w-full px-2 py-1 text-xs bg-neutral-100 border border-neutral-400 rounded text-neutral-900 font-mono-num"
                >
                  <optgroup label="East District (Redlined)">
                    {EAST_ZIPS.map(z => (
                      <option key={z} value={z}>{z} (East)</option>
                    ))}
                  </optgroup>
                  <optgroup label="West District (Affluent)">
                    {WEST_ZIPS.map(z => (
                      <option key={z} value={z}>{z} (West)</option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div>
                <label className="block text-[0.6875rem] font-typewriter text-neutral-800 font-bold mb-1">
                  Demographic Group:
                </label>
                <select
                  value={group}
                  onChange={(e) => setGroup(e.target.value as DemographicGroup)}
                  className="w-full px-2 py-1 text-xs bg-neutral-100 border border-neutral-400 rounded text-neutral-900 font-sans"
                >
                  <option value="Group B">Group B (East Core)</option>
                  <option value="Group A">Group A (West Core)</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#C0392B] hover:bg-[#A93226] text-white font-typewriter text-xs font-bold tracking-wider rounded shadow-lg transition-transform hover:scale-102 flex items-center justify-center gap-2 cursor-pointer mt-4"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'TrustScore AI Underwriting...' : 'SUBMIT CASE APPLICATION'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
