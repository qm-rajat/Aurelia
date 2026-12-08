'use client';

import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import {
  AvatarAppearance,
  LanguageMode,
  ModelConfig,
  PersonaProfile,
  VoiceName,
} from '@/lib/types';

interface PersonaPanelProps {
  persona: PersonaProfile;
  modelConfig: ModelConfig;
  onUpdatePersona: (next: PersonaProfile) => void;
  onUpdateModelConfig: (next: ModelConfig) => void;
  onPreviewVoice: (voiceName: VoiceName, style: string) => Promise<void>;
}

const VOICES: { name: VoiceName; note: string }[] = [
  { name: 'Kore', note: 'Warm, expressive alto' },
  { name: 'Zephyr', note: 'Bright, airy conversational' },
  { name: 'Puck', note: 'Lively, playful cadence' },
  { name: 'Charon', note: 'Calm, grounded lower tone' },
  { name: 'Fenrir', note: 'Deep, steady resonant voice' },
];

const LANGUAGES: LanguageMode[] = ['English', 'Hindi', 'Hinglish'];

const SKIN_SWATCHES = ['#F2CEB8', '#DFB195', '#C68F6E', '#9C684C', '#6B4230'];
const HAIR_SWATCHES = ['#1A1514', '#251B18', '#4A2E20', '#7E4D31', '#B89572', '#332A38'];
const EYE_SWATCHES = ['#5B4636', '#3A6058', '#445E7D', '#6F5841', '#262328'];
const LIP_SWATCHES = ['#B96B6B', '#C97F78', '#9F4B53', '#A86E62', '#823D48'];
const OUTFIT_SWATCHES = ['#26232B', '#1C252E', '#3A2829', '#2B302A', '#3D352E'];

export default function PersonaPanel({
  persona,
  modelConfig,
  onUpdatePersona,
  onUpdateModelConfig,
  onPreviewVoice,
}: PersonaPanelProps) {
  const [previewing, setPreviewing] = useState(false);

  const updateAppearance = (patch: Partial<AvatarAppearance>) => {
    onUpdatePersona({
      ...persona,
      appearance: { ...persona.appearance, ...patch },
    });
  };

  const handlePreview = async () => {
    setPreviewing(true);
    try {
      await onPreviewVoice(persona.voiceName, persona.voiceStyle);
    } finally {
      setPreviewing(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-6 py-8 md:px-10">
      <div className="max-w-4xl mx-auto space-y-10">
        {/* Section Heading */}
        <div className="border-b border-white/8 pb-6">
          <h1 className="font-display text-3xl md:text-4xl font-medium text-[#F6F1EC]">
            Persona & Appearance
          </h1>
          <p className="mt-2 text-sm text-[#9F9790] max-w-2xl leading-relaxed">
            Shape your companion&apos;s identity, speech rhythm, language, voice tone, live 3D visual palette, and language model backend. Changes apply immediately to the next turn.
          </p>
        </div>

        {/* Identity & Narrative */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs font-medium text-[#BFB7B0] mb-2">
              Companion Name
            </label>
            <input
              type="text"
              value={persona.name}
              onChange={(e) => onUpdatePersona({ ...persona, name: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-[#15141A] px-3.5 py-2.5 text-sm text-[#F2EEE9] focus:border-[#D99372]/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#BFB7B0] mb-2">
              Your Name
            </label>
            <input
              type="text"
              value={persona.userName}
              onChange={(e) => onUpdatePersona({ ...persona, userName: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-[#15141A] px-3.5 py-2.5 text-sm text-[#F2EEE9] focus:border-[#D99372]/60 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#BFB7B0] mb-2">
              Personality & Emotional Temperament
            </label>
            <textarea
              rows={3}
              value={persona.personality}
              onChange={(e) => onUpdatePersona({ ...persona, personality: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-[#15141A] px-3.5 py-2.5 text-sm text-[#F2EEE9] leading-relaxed focus:border-[#D99372]/60 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#BFB7B0] mb-2">
              Speech Style & Conversational Cadence
            </label>
            <textarea
              rows={3}
              value={persona.speechStyle}
              onChange={(e) => onUpdatePersona({ ...persona, speechStyle: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-[#15141A] px-3.5 py-2.5 text-sm text-[#F2EEE9] leading-relaxed focus:border-[#D99372]/60 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#BFB7B0] mb-2">
              Backstory & Shared Context
            </label>
            <textarea
              rows={3}
              value={persona.backstory}
              onChange={(e) => onUpdatePersona({ ...persona, backstory: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-[#15141A] px-3.5 py-2.5 text-sm text-[#F2EEE9] leading-relaxed focus:border-[#D99372]/60 focus:outline-none"
            />
          </div>
        </section>

        {/* Language & Voice */}
        <section className="pt-8 border-t border-white/8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-medium text-[#F6F1EC]">Voice & Language</h2>
              <p className="text-xs text-[#8E8680] mt-0.5">
                Real-time Gemini neural speech synthesis driving 3D facial lip-sync.
              </p>
            </div>
            <button
              type="button"
              onClick={handlePreview}
              disabled={previewing}
              className="inline-flex items-center gap-2 rounded-lg border border-[#D99372]/40 bg-[#D99372]/14 px-4 py-2 text-xs font-medium text-[#F5CBB5] hover:bg-[#D99372]/22 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4" />
              {previewing ? 'Synthesizing...' : 'Preview Voice'}
            </button>
          </div>

          {/* Language Selector */}
          <div>
            <label className="block text-xs font-medium text-[#BFB7B0] mb-2">
              Conversation Language
            </label>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#15141A] border border-white/8">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onUpdatePersona({ ...persona, language: lang })}
                  className={`px-4 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap ${
                    persona.language === lang
                      ? 'bg-[#D99372] text-[#0E0D12] font-semibold'
                      : 'text-[#BDB5AE] hover:text-white'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          {/* Voice Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {VOICES.map((v) => {
              const active = persona.voiceName === v.name;
              return (
                <button
                  key={v.name}
                  type="button"
                  onClick={() => onUpdatePersona({ ...persona, voiceName: v.name })}
                  className={`text-left rounded-lg border px-3.5 py-3 transition-colors ${
                    active
                      ? 'border-[#D99372] bg-[#D99372]/12 text-[#F6F1EC]'
                      : 'border-white/8 bg-[#15141A] text-[#BDB5AE] hover:border-white/20'
                  }`}
                >
                  <p className="text-sm font-medium">{v.name}</p>
                  <p className="mt-0.5 text-[11px] text-[#8E8680]">{v.note}</p>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#BFB7B0] mb-2">
              Vocal Direction & Emotional Delivery
            </label>
            <input
              type="text"
              value={persona.voiceStyle}
              onChange={(e) => onUpdatePersona({ ...persona, voiceStyle: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-[#15141A] px-3.5 py-2.5 text-sm text-[#F2EEE9] focus:border-[#D99372]/60 focus:outline-none"
            />
          </div>
        </section>

        {/* Live 3D Sculpted Avatar Palette */}
        <section className="pt-8 border-t border-white/8 space-y-5">
          <div>
            <h2 className="text-lg font-medium text-[#F6F1EC]">3D Portrait Palette</h2>
            <p className="text-xs text-[#8E8680] mt-0.5">
              Customize skin complexion, hair tone, iris color, lip shade, and studio knitwear live on the built-in 3D character.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {[
              { label: 'Skin Tone', key: 'skinTone' as const, swatches: SKIN_SWATCHES },
              { label: 'Hair Shade', key: 'hairColor' as const, swatches: HAIR_SWATCHES },
              { label: 'Eye Iris', key: 'eyeColor' as const, swatches: EYE_SWATCHES },
              { label: 'Lip Tint', key: 'lipTint' as const, swatches: LIP_SWATCHES },
              { label: 'Knitwear', key: 'outfitColor' as const, swatches: OUTFIT_SWATCHES },
            ].map((group) => (
              <div key={group.key}>
                <p className="text-xs font-medium text-[#BFB7B0] mb-2.5">{group.label}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {group.swatches.map((hex) => {
                    const selected =
                      persona.appearance[group.key].toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateAppearance({ [group.key]: hex })}
                        className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-105 ${
                          selected
                            ? 'border-[#F2EEE9] ring-2 ring-[#D99372]/50'
                            : 'border-white/15'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Select ${group.label} ${hex}`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Model Provider Switcher (PRD F11) */}
        <section className="pt-8 border-t border-white/8 space-y-5 pb-8">
          <div>
            <h2 className="text-lg font-medium text-[#F6F1EC]">Language Model Backend</h2>
            <p className="text-xs text-[#8E8680] mt-0.5">
              Memory and persona layers remain portable across Gemini Cloud API and local Ollama models (including your fine-tuned LoRA GGUF).
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#15141A] border border-white/8">
            <button
              type="button"
              onClick={() => onUpdateModelConfig({ ...modelConfig, provider: 'gemini' })}
              className={`px-4 py-2 text-xs rounded-md transition-colors whitespace-nowrap ${
                modelConfig.provider === 'gemini'
                  ? 'bg-[#D99372] text-[#0E0D12] font-semibold'
                  : 'text-[#BDB5AE] hover:text-white'
              }`}
            >
              Gemini 4 Hydrogen (API)
            </button>
            <button
              type="button"
              onClick={() => onUpdateModelConfig({ ...modelConfig, provider: 'ollama' })}
              className={`px-4 py-2 text-xs rounded-md transition-colors whitespace-nowrap ${
                modelConfig.provider === 'ollama'
                  ? 'bg-[#D99372] text-[#0E0D12] font-semibold'
                  : 'text-[#BDB5AE] hover:text-white'
              }`}
            >
              Local Ollama (Custom LLM / LoRA)
            </button>
          </div>

          {modelConfig.provider === 'ollama' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-medium text-[#BFB7B0] mb-2">
                  Ollama Base URL
                </label>
                <input
                  type="url"
                  value={modelConfig.ollamaUrl}
                  onChange={(e) =>
                    onUpdateModelConfig({ ...modelConfig, ollamaUrl: e.target.value })
                  }
                  placeholder="http://localhost:11434"
                  className="w-full rounded-lg border border-white/10 bg-[#15141A] px-3.5 py-2.5 text-sm font-mono text-[#F2EEE9] focus:border-[#D99372]/60 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#BFB7B0] mb-2">
                  Model or Fine-Tuned Adapter Name
                </label>
                <input
                  type="text"
                  value={modelConfig.ollamaModel}
                  onChange={(e) =>
                    onUpdateModelConfig({ ...modelConfig, ollamaModel: e.target.value })
                  }
                  placeholder="qwen2.5:7b"
                  className="w-full rounded-lg border border-white/10 bg-[#15141A] px-3.5 py-2.5 text-sm font-mono text-[#F2EEE9] focus:border-[#D99372]/60 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-6 pt-2">
            <label className="inline-flex items-center gap-2.5 text-sm text-[#D7CFC8] cursor-pointer">
              <input
                type="checkbox"
                checked={modelConfig.autoSpeak}
                onChange={(e) =>
                  onUpdateModelConfig({ ...modelConfig, autoSpeak: e.target.checked })
                }
                className="h-4 w-4 rounded accent-[#D99372]"
              />
              Auto-speak companion replies with 3D lip-sync
            </label>
            <label className="inline-flex items-center gap-2.5 text-sm text-[#D7CFC8] cursor-pointer">
              <input
                type="checkbox"
                checked={modelConfig.autoExtractMemory}
                onChange={(e) =>
                  onUpdateModelConfig({
                    ...modelConfig,
                    autoExtractMemory: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded accent-[#D99372]"
              />
              Automatically extract durable facts during conversations
            </label>
          </div>
        </section>
      </div>
    </div>
  );
}
