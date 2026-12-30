import React from 'react';
import {Check} from 'lucide-react';
import {PLANS} from '../lib/studioConfig';
import {useStudio} from '../context/StudioContext';

export const PlansAndCredits: React.FC = () => {
  const {user, profile, ledger, signInWithGoogle} = useStudio();

  return (
    <div className="space-y-10 pb-12">
      <div className="space-y-2 max-w-2xl">
        <p className="text-xs text-indigo-300">Transparent Credit Usage · Daily Allowances</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
          Plans &amp; Credits
        </h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          Start free with 20 daily credits for scripts, storyboards, and voice narration. Higher tiers outline planned production allowances when billing checkout is connected.
        </p>
      </div>

      {/* Plan Cards */}
      <div className="grid md:grid-cols-3 gap-5">
        {PLANS.map((plan) => {
          const isCurrent = (profile?.plan || 'free') === plan.id;
          return (
            <div
              key={plan.id}
              className={`rounded-2xl p-6 flex flex-col justify-between gap-6 border ${
                'featured' in plan && plan.featured
                  ? 'bg-[#121631] border-indigo-500/50 shadow-xl shadow-indigo-950/40'
                  : 'studio-surface'
              }`}
            >
              <div className="space-y-4">
                <div className="space-y-1">
                  <p className="text-xs text-slate-400">{plan.audience}</p>
                  <h2 className="text-xl font-bold text-white">{plan.name}</h2>
                </div>

                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-white font-mono tabular-nums">
                    {plan.priceMonthly}
                  </span>
                  <span className="text-xs text-slate-400">/ month</span>
                </div>

                <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-800/80 text-xs">
                  <div>
                    <p className="text-white font-mono tabular-nums font-semibold">
                      {plan.dailyCredits} / day
                    </p>
                    <p className="text-slate-400">Daily credits</p>
                  </div>
                  <div>
                    <p className="text-white font-mono tabular-nums font-semibold">
                      {plan.maxQuality}
                    </p>
                    <p className="text-slate-400">Max output</p>
                  </div>
                </div>

                <ul className="space-y-2.5 text-xs text-slate-300">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {isCurrent ? (
                <div className="py-2.5 rounded-lg text-center text-xs font-semibold border border-indigo-400/35 bg-indigo-500/15 text-indigo-200">
                  Active Plan
                </div>
              ) : (
                <button
                  disabled
                  className="py-2.5 rounded-lg text-center text-xs font-medium border border-slate-700 bg-slate-900/60 text-slate-400 cursor-not-allowed"
                  title="Connect Stripe or Play Billing to enable paid subscriptions"
                >
                  Connect billing to enable
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Transparent Credit Cost Table */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 studio-surface rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Credit Cost Breakdown</h2>
          <div className="divide-y divide-slate-800/80 text-xs">
            <div className="py-3 flex justify-between">
              <span className="text-slate-300">Prompt Enhancement</span>
              <span className="font-mono text-white tabular-nums">0 credits</span>
            </div>
            <div className="py-3 flex justify-between">
              <span className="text-slate-300">AI Voice Narration (WAV)</span>
              <span className="font-mono text-white tabular-nums">0 credits</span>
            </div>
            <div className="py-3 flex justify-between">
              <span className="text-slate-300">Multi-Scene Storyboard</span>
              <span className="font-mono text-white tabular-nums">1 credit</span>
            </div>
            <div className="py-3 flex justify-between">
              <span className="text-slate-300">Text-to-Image / Image-to-Image</span>
              <span className="font-mono text-white tabular-nums">2 credits</span>
            </div>
            <div className="py-3 flex justify-between">
              <span className="text-slate-300">Standard AI Video Render</span>
              <span className="font-mono text-white tabular-nums">5–6 credits</span>
            </div>
            <div className="py-3 flex justify-between">
              <span className="text-slate-300">AI Movie Sequence / Music Video</span>
              <span className="font-mono text-white tabular-nums">7–8 credits</span>
            </div>
            <div className="py-3 flex justify-between">
              <span className="text-slate-300">Editing Studio Export (WebM)</span>
              <span className="font-mono text-white tabular-nums">0 credits (local)</span>
            </div>
          </div>
        </div>

        {/* Credit Ledger */}
        <div className="lg:col-span-7 studio-surface rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800/80 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Usage Ledger</h2>
            {profile && (
              <span className="text-xs font-mono text-indigo-300 tabular-nums">
                Balance: {profile.dailyCredits} credits
              </span>
            )}
          </div>

          {!user ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-xs text-slate-400">Sign in to view your live credit usage history.</p>
              <button
                onClick={signInWithGoogle}
                className="studio-gradient-btn px-4 py-2 rounded-lg text-xs font-semibold text-white"
              >
                Sign in with Google
              </button>
            </div>
          ) : ledger.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No credit transactions recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-3 px-4 font-medium">Action</th>
                    <th className="py-3 px-4 font-medium">Note</th>
                    <th className="py-3 px-4 font-medium text-right">Change</th>
                    <th className="py-3 px-4 font-medium text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {ledger.map((row) => (
                    <tr key={row.id}>
                      <td className="py-3 px-4 text-slate-200 whitespace-nowrap">{row.action}</td>
                      <td className="py-3 px-4 text-slate-400 max-w-[200px] truncate">{row.note}</td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums ${
                          row.delta >= 0 ? 'text-emerald-300' : 'text-slate-300'
                        }`}
                      >
                        {row.delta >= 0 ? `+${row.delta}` : row.delta}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                        {row.balanceAfter}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
