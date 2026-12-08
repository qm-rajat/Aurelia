'use client';

import React, { useRef, useState } from 'react';
import { Download, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { CompanionBackup, WellbeingConfig } from '@/lib/types';

interface PrivacyPanelProps {
  wellbeing: WellbeingConfig;
  stats: {
    messageCount: number;
    memoryCount: number;
    summaryCount: number;
    trainingCount: number;
  };
  onUpdateWellbeing: (next: WellbeingConfig) => void;
  onExportBackup: () => void;
  onImportBackup: (backup: CompanionBackup) => void;
  onDeleteAllData: () => void;
}

const REMINDER_OPTIONS = [
  { label: 'Off', value: 0 },
  { label: '30 min', value: 30 },
  { label: '45 min', value: 45 },
  { label: '60 min', value: 60 },
];

export default function PrivacyPanel({
  wellbeing,
  stats,
  onUpdateWellbeing,
  onExportBackup,
  onImportBackup,
  onDeleteAllData,
}: PrivacyPanelProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleRestoreFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as CompanionBackup;
      if (!parsed.persona || !Array.isArray(parsed.messages)) {
        setNotice('Selected JSON file is not a valid Aurelia backup.');
        return;
      }
      onImportBackup(parsed);
      setNotice('Full companion backup restored locally.');
    } catch {
      setNotice('Could not read JSON backup file.');
    }
  };

  return (
    <div className="h-full overflow-y-auto px-6 py-8 md:px-10">
      <div className="max-w-4xl mx-auto space-y-10 pb-10">
        {/* Heading */}
        <div className="border-b border-white/8 pb-6">
          <h1 className="font-display text-3xl md:text-4xl font-medium text-[#F6F1EC]">
            Privacy, Data Ownership &amp; Wellbeing
          </h1>
          <p className="mt-2 text-sm text-[#9F9790] max-w-2xl leading-relaxed">
            Built for private single-user control. Your conversations, memories, persona configuration, and training sets are stored locally on this device with full export and instant deletion.
          </p>
        </div>

        {notice && (
          <div className="rounded-lg border border-[#D99372]/35 bg-[#D99372]/12 px-4 py-2.5 text-xs text-[#F5CBB5]">
            {notice}
          </div>
        )}

        {/* Local Storage Inventory */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Chat Messages', value: stats.messageCount },
            { label: 'Stored Memories', value: stats.memoryCount },
            { label: 'Session Summaries', value: stats.summaryCount },
            { label: 'Training Pairs', value: stats.trainingCount },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-white/8 bg-[#141319] px-4 py-4"
            >
              <p className="text-xs text-[#8E8680]">{item.label}</p>
              <p className="mt-1.5 text-2xl font-mono tabular-nums text-[#F6F1EC]">
                {item.value}
              </p>
            </div>
          ))}
        </section>

        {/* Wellbeing Guardrails (PRD §10) */}
        <section className="pt-6 border-t border-white/8 space-y-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#D99372]" />
            <h2 className="text-lg font-medium text-[#F6F1EC]">
              Wellbeing &amp; Honesty Guardrails
            </h2>
          </div>

          <div className="space-y-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={wellbeing.transparencyGuardrail}
                onChange={(e) =>
                  onUpdateWellbeing({
                    ...wellbeing,
                    transparencyGuardrail: e.target.checked,
                  })
                }
                className="mt-1 h-4 w-4 rounded accent-[#D99372]"
              />
              <div>
                <p className="text-sm text-[#F2EEE9]">AI Honesty Principle</p>
                <p className="text-xs text-[#8E8680]">
                  The companion remains transparent about being an AI and never claims to be biologically human or to have a physical body.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={wellbeing.encourageRealWorld}
                onChange={(e) =>
                  onUpdateWellbeing({
                    ...wellbeing,
                    encourageRealWorld: e.target.checked,
                  })
                }
                className="mt-1 h-4 w-4 rounded accent-[#D99372]"
              />
              <div>
                <p className="text-sm text-[#F2EEE9]">Healthy Real-World Connection</p>
                <p className="text-xs text-[#8E8680]">
                  Encourages real-world friendships, rest, and offline balance rather than replacing human relationships.
                </p>
              </div>
            </label>

            <div className="pt-2">
              <p className="text-xs font-medium text-[#BFB7B0] mb-2">
                Optional Session Break Reminder
              </p>
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#141319] border border-white/8">
                {REMINDER_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      onUpdateWellbeing({
                        ...wellbeing,
                        sessionReminderMinutes: opt.value,
                      })
                    }
                    className={`px-3.5 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap ${
                      wellbeing.sessionReminderMinutes === opt.value
                        ? 'bg-[#D99372] text-[#0E0D12] font-semibold'
                        : 'text-[#BDB5AE] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Full Export, Restore & One-Click Delete */}
        <section className="pt-6 border-t border-white/8 space-y-5">
          <h2 className="text-lg font-medium text-[#F6F1EC]">
            Backup, Portability &amp; Deletion
          </h2>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-2 rounded-lg bg-[#D99372] px-4 py-2.5 text-xs font-semibold text-[#0E0D12] hover:bg-[#E4A586] transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Export Full JSON Backup
            </button>

            <input
              ref={fileRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleRestoreFile(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-[#141319] px-4 py-2.5 text-xs font-medium text-[#F2EEE9] hover:bg-white/6 transition-colors whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              Restore from JSON
            </button>
          </div>

          <div className="rounded-xl border border-red-400/20 bg-red-950/20 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-red-200">Delete All Local Data</p>
              <p className="mt-1 text-xs text-red-200/70">
                Permanently erases all chat history, extracted facts, session summaries, training pairs, and resets persona settings on this browser.
              </p>
            </div>

            {!confirmWipe ? (
              <button
                type="button"
                onClick={() => setConfirmWipe(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-red-400/35 px-4 py-2 text-xs font-medium text-red-200 hover:bg-red-500/20 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Everything
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteAllData();
                    setConfirmWipe(false);
                    setNotice('All local data has been permanently erased and reset.');
                  }}
                  className="rounded-lg bg-red-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-600 transition-colors whitespace-nowrap"
                >
                  Confirm Permanent Erase
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmWipe(false)}
                  className="rounded-lg px-3 py-2 text-xs text-[#BFB7B0] hover:text-white"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
