import React, { useEffect, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { AppSettings, CurrencyCode, EventType } from '../../types/trikuma';
import { SurfaceCard } from '../ui/SurfaceCard';
import { ToggleSwitch } from '../ui/ToggleSwitch';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onResetDemoData: () => void;
}

const CURRENCIES: { code: CurrencyCode; label: string }[] = [
  { code: 'MYR', label: 'MYR (RM) — Malaysian Ringgit' },
  { code: 'USD', label: 'USD ($) — US Dollar' },
  { code: 'EUR', label: 'EUR (€) — Euro' },
  { code: 'GBP', label: 'GBP (£) — British Pound' },
  { code: 'CAD', label: 'CAD ($) — Canadian Dollar' },
  { code: 'JPY', label: 'JPY (¥) — Japanese Yen' },
];

const EVENT_TYPES: EventType[] = [
  'Corporate Summit',
  'Private Gala',
  'Wedding & Reception',
  'Product Launch',
  'Executive Retreat',
  'Community Gathering',
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onResetDemoData,
}) => {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [resetFeedback, setResetFeedback] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const sanitizedName = draft.plannerName.trim() || 'Clara Vance';
    const nextSettings: AppSettings = {
      ...draft,
      plannerName: sanitizedName,
    };
    setDraft(nextSettings);
    onUpdateSettings(nextSettings);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 2500);
  };

  const handleConfirmReset = () => {
    onResetDemoData();
    setConfirmReset(false);
    setResetFeedback(true);
    window.setTimeout(() => setResetFeedback(false), 2500);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-[26px] font-semibold text-[#38302B] leading-tight">
          Settings
        </h1>
        <p className="text-sm text-[#6E625A] mt-1">
          Configure planner identity, event defaults, and alert preferences for your
          workspace.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* 1. Planner Profile */}
        <SurfaceCard padding="lg" className="space-y-4">
          <div className="pb-3 border-b border-[#38302B]/10">
            <h2 className="font-display text-lg font-medium text-[#38302B]">
              Planner Profile
            </h2>
            <p className="text-xs text-[#6E625A] mt-0.5">
              Used for your workspace greeting, sidebar profile, and new checklist tasks
            </p>
          </div>

          <div className="max-w-md">
            <label
              htmlFor="set-name"
              className="block text-xs font-medium text-[#38302B] mb-1.5"
            >
              Full Name
            </label>
            <input
              id="set-name"
              type="text"
              value={draft.plannerName}
              onChange={(e) => setDraft({ ...draft, plannerName: e.target.value })}
              placeholder="Enter your full name"
              className="w-full px-3.5 py-2 text-sm bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] focus:outline-none focus:border-[#C9785D]"
            />
          </div>
        </SurfaceCard>

        {/* 2. Planning Defaults */}
        <SurfaceCard padding="lg" className="space-y-4">
          <div className="pb-3 border-b border-[#38302B]/10">
            <h2 className="font-display text-lg font-medium text-[#38302B]">
              Planning Defaults
            </h2>
            <p className="text-xs text-[#6E625A] mt-0.5">
              Applied across budget displays and pre-filled when creating new event briefs
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="set-currency"
                className="block text-xs font-medium text-[#38302B] mb-1.5"
              >
                Default Currency
              </label>
              <select
                id="set-currency"
                value={draft.currency}
                onChange={(e) =>
                  setDraft({ ...draft, currency: e.target.value as CurrencyCode })
                }
                className="w-full px-3 py-2 text-sm bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] focus:outline-none focus:border-[#C9785D]"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="set-contingency"
                className="block text-xs font-medium text-[#38302B] mb-1.5"
              >
                Contingency Reserve (%)
              </label>
              <input
                id="set-contingency"
                type="number"
                min={0}
                max={30}
                value={draft.defaultContingencyPct}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    defaultContingencyPct: Math.min(
                      30,
                      Math.max(0, Number(e.target.value) || 0)
                    ),
                  })
                }
                className="w-full px-3 py-2 text-sm bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] font-mono tabular-nums focus:outline-none focus:border-[#C9785D]"
              />
            </div>

            <div>
              <label
                htmlFor="set-event-type"
                className="block text-xs font-medium text-[#38302B] mb-1.5"
              >
                Default Event Type
              </label>
              <select
                id="set-event-type"
                value={draft.defaultEventType}
                onChange={(e) =>
                  setDraft({ ...draft, defaultEventType: e.target.value as EventType })
                }
                className="w-full px-3 py-2 text-sm bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] focus:outline-none focus:border-[#C9785D]"
              >
                {EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </SurfaceCard>

        {/* 3. Planning Preferences */}
        <SurfaceCard padding="lg" className="space-y-2">
          <div className="pb-2 border-b border-[#38302B]/10">
            <h2 className="font-display text-lg font-medium text-[#38302B]">
              Planning Preferences
            </h2>
            <p className="text-xs text-[#6E625A] mt-0.5">
              Control active risk and budget warnings shown across your event plans
            </p>
          </div>

          <div className="divide-y divide-[#38302B]/8">
            <ToggleSwitch
              id="toggle-risk-alerts"
              label="Critical Risk Alerts"
              description="Highlight unresolved Devil's Advocate conflicts on the Dashboard and Event Plan views."
              checked={draft.notifications.riskAlerts}
              onChange={(val) =>
                setDraft({
                  ...draft,
                  notifications: { ...draft.notifications, riskAlerts: val },
                })
              }
            />
            <ToggleSwitch
              id="toggle-budget-warn"
              label="Budget Threshold Warnings"
              description="Flag vendor categories when committed quotes exceed initial allocations."
              checked={draft.notifications.budgetThreshold}
              onChange={(val) =>
                setDraft({
                  ...draft,
                  notifications: { ...draft.notifications, budgetThreshold: val },
                })
              }
            />
          </div>
        </SurfaceCard>

        {/* Save Preferences */}
        <div className="flex items-center justify-end gap-3 pt-1">
          {savedFeedback && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5D664B]">
              <Check className="w-3.5 h-3.5 text-[#899078]" />
              Preferences saved
            </span>
          )}
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-sm font-medium hover:bg-[#B5654B] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9785D] cursor-pointer whitespace-nowrap"
          >
            Save Preferences
          </button>
        </div>
      </form>

      {/* 4. Data Management (Separate, less prominent section) */}
      <section
        aria-labelledby="data-management-heading"
        className="pt-6 border-t border-[#38302B]/10"
      >
        <div className="rounded-xl border border-[#38302B]/10 bg-[#FAF5EF] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2
              id="data-management-heading"
              className="text-sm font-medium text-[#38302B]"
            >
              Data Management
            </h2>
            <p className="text-xs text-[#6E625A] leading-relaxed">
              Restore the default demonstration events and reset saved preferences in this
              browser.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {resetFeedback && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5D664B]">
                <Check className="w-3.5 h-3.5 text-[#899078]" />
                Data restored
              </span>
            )}

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#38302B]/15 bg-[#FFFDF9] text-xs font-medium text-[#6E625A] hover:text-[#38302B] hover:border-[#38302B]/30 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Demonstration Data</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#8B5E46] font-medium">
                  Reset all changes?
                </span>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="px-3.5 py-1.5 rounded-lg bg-[#8B5E46] text-[#FFFDF9] text-xs font-medium hover:bg-[#754D38] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#6E625A] hover:text-[#38302B] cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
