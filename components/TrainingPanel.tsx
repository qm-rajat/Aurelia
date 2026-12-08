'use client';

import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  FileCode2,
  Filter,
  MessageSquarePlus,
  Trash2,
  Upload,
} from 'lucide-react';
import { ChatMessage, PersonaProfile, TrainingExample } from '@/lib/types';
import {
  buildJsonlDataset,
  buildLoraTrainingScript,
  parseRawConversationImport,
} from '@/lib/storage';

interface TrainingPanelProps {
  persona: PersonaProfile;
  messages: ChatMessage[];
  examples: TrainingExample[];
  onSetExamples: (next: TrainingExample[]) => void;
}

function downloadFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function TrainingPanel({
  persona,
  messages,
  examples,
  onSetExamples,
}: TrainingPanelProps) {
  const [pasteInput, setPasteInput] = useState('');
  const [redactPii, setRedactPii] = useState(true);
  const [cleaning, setCleaning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const activeCount = examples.filter((e) => e.activeInPrompt).length;
  const avgScore =
    examples.length > 0
      ? (examples.reduce((acc, e) => acc + e.qualityScore, 0) / examples.length).toFixed(1)
      : '0.0';

  const handleParsePaste = () => {
    const parsed = parseRawConversationImport(pasteInput);
    if (parsed.length === 0) {
      setStatusMsg(
        'Could not detect turn pairs. Paste JSON/JSONL or "Me: ... / Companion: ..." dialogue lines.'
      );
      return;
    }
    onSetExamples([...parsed, ...examples]);
    setPasteInput('');
    setStatusMsg(`Imported ${parsed.length} conversation pairs from pasted text.`);
  };

  const handleFileUpload = async (file: File) => {
    const text = await file.text();
    const parsed = parseRawConversationImport(text);
    if (parsed.length === 0) {
      setStatusMsg(`No valid conversation pairs found in ${file.name}.`);
      return;
    }
    onSetExamples([...parsed, ...examples]);
    setStatusMsg(`Imported ${parsed.length} conversation pairs from ${file.name}.`);
  };

  const handleHarvestCurrentChat = () => {
    const harvested: TrainingExample[] = [];
    const now = Date.now();
    for (let i = 0; i < messages.length - 1; i++) {
      if (messages[i].role === 'user' && messages[i + 1].role === 'assistant') {
        const u = messages[i].content.trim();
        const a = messages[i + 1].content.trim();
        const exists = examples.some((ex) => ex.userPrompt === u && ex.assistantReply === a);
        if (u && a && !exists) {
          harvested.push({
            id: `chat-${now}-${i}`,
            userPrompt: u,
            assistantReply: a,
            emotion: messages[i + 1].emotion ?? 'warm',
            qualityScore: 4,
            activeInPrompt: true,
            source: 'chat',
            createdAt: now,
          });
        }
      }
    }
    if (harvested.length === 0) {
      setStatusMsg('All current chat turns are already in your training dataset.');
      return;
    }
    onSetExamples([...harvested, ...examples]);
    setStatusMsg(`Added ${harvested.length} conversation pairs from your current session.`);
  };

  const handleCleanWithGemini = async () => {
    if (examples.length === 0) return;
    setCleaning(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/dataset/clean', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examples, persona, redactPii }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || 'Dataset cleaning failed.');
        return;
      }

      const cleanedMap = new Map<number, (typeof data.cleaned)[number]>();
      for (const row of data.cleaned ?? []) {
        cleanedMap.set(row.index, row);
      }

      const batchLimit = Math.min(30, examples.length);
      const updatedBatch: TrainingExample[] = [];
      for (let i = 0; i < batchLimit; i++) {
        const cleanedRow = cleanedMap.get(i);
        if (cleanedRow) {
          updatedBatch.push({
            ...examples[i],
            userPrompt: cleanedRow.userPrompt,
            assistantReply: cleanedRow.assistantReply,
            emotion: cleanedRow.emotion,
            qualityScore: cleanedRow.qualityScore,
          });
        }
      }

      const remaining = examples.slice(batchLimit);
      onSetExamples([...updatedBatch, ...remaining]);
      setStatusMsg(
        `Cleaned ${updatedBatch.length} pairs, filtered ${data.droppedCount ?? 0} low-quality turns, and calibrated emotion tags.`
      );
    } catch {
      setStatusMsg('Network error while cleaning dataset.');
    } finally {
      setCleaning(false);
    }
  };

  const toggleActive = (id: string) => {
    onSetExamples(
      examples.map((ex) =>
        ex.id === id ? { ...ex, activeInPrompt: !ex.activeInPrompt } : ex
      )
    );
  };

  const deleteExample = (id: string) => {
    onSetExamples(examples.filter((ex) => ex.id !== id));
  };

  const handleExportJsonl = () => {
    if (examples.length === 0) return;
    const jsonl = buildJsonlDataset(persona, examples);
    downloadFile('aurelia_dataset.jsonl', jsonl, 'application/x-ndjson');
  };

  const handleExportLoraScript = () => {
    const script = buildLoraTrainingScript(persona);
    downloadFile('train_lora.py', script, 'text/x-python');
  };

  return (
    <div className="h-full overflow-y-auto px-6 py-8 md:px-10">
      <div className="max-w-5xl mx-auto space-y-8 pb-10">
        {/* Header & Metrics */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/8 pb-6">
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-medium text-[#F6F1EC]">
              Conversation Data &amp; LoRA Training
            </h1>
            <p className="mt-2 text-sm text-[#9F9790] max-w-2xl leading-relaxed">
              Train exclusively on your own past conversations. Active examples calibrate {persona.name}&apos;s live phrasing immediately, and you can export a cleaned JSONL dataset plus Unsloth QLoRA script for local GPU fine-tuning.
            </p>
          </div>

          <div className="flex items-center gap-5 text-xs text-[#9F9790] font-mono tabular-nums">
            <span>{examples.length} total pairs</span>
            <span aria-hidden="true">·</span>
            <span>{activeCount} active in live prompt</span>
            <span aria-hidden="true">·</span>
            <span>Avg quality {avgScore}/5</span>
          </div>
        </div>

        {/* Status Feedback */}
        {statusMsg && (
          <div className="rounded-lg border border-[#D99372]/30 bg-[#D99372]/10 px-4 py-2.5 text-xs text-[#F5CBB5]">
            {statusMsg}
          </div>
        )}

        {/* Import & Pipeline Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Import Box */}
          <div className="lg:col-span-2 rounded-xl border border-white/8 bg-[#141319] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-[#F6F1EC]">
                Import Past Conversations
              </h2>
              <div className="flex items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,.jsonl,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFileUpload(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/12 px-3 py-1.5 text-xs text-[#D7CFC8] hover:bg-white/6 transition-colors whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload JSON / TXT
                </button>
                <button
                  type="button"
                  onClick={handleHarvestCurrentChat}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/12 px-3 py-1.5 text-xs text-[#D7CFC8] hover:bg-white/6 transition-colors whitespace-nowrap"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  Import Current Chat
                </button>
              </div>
            </div>

            <textarea
              rows={4}
              value={pasteInput}
              onChange={(e) => setPasteInput(e.target.value)}
              placeholder={`Paste JSON, JSONL, or plain chat transcripts:\nRajat: Long day debugging shaders, finally fixed the lighting.\nAria: That feeling when the reflections finally click is unbeatable—want to unwind with some music?`}
              className="w-full rounded-lg border border-white/10 bg-[#1B1922] px-3.5 py-2.5 text-xs font-mono text-[#EAE4DD] placeholder:text-[#706863] focus:border-[#D99372]/60 focus:outline-none leading-relaxed"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#8E8680]">
                Supports JSON arrays, ChatML JSONL, and WhatsApp/plain dialogue logs.
              </span>
              <button
                type="button"
                onClick={handleParsePaste}
                disabled={!pasteInput.trim()}
                className="rounded-lg bg-white/10 px-4 py-2 text-xs font-medium text-[#F6F1EC] hover:bg-white/16 disabled:opacity-40 transition-colors"
              >
                Parse &amp; Add Pairs
              </button>
            </div>
          </div>

          {/* Clean & Export Actions */}
          <div className="rounded-xl border border-white/8 bg-[#141319] p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <h2 className="text-sm font-medium text-[#F6F1EC]">
                Clean &amp; Fine-Tune Export
              </h2>
              <p className="text-xs text-[#8E8680] leading-relaxed">
                Filter noisy turns, label facial emotions, optionally scrub PII, then export your QLoRA bundle for an 8 GB+ GPU or Ollama.
              </p>

              <label className="flex items-center gap-2.5 text-xs text-[#D7CFC8] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={redactPii}
                  onChange={(e) => setRedactPii(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#D99372]"
                />
                Redact emails, phones &amp; addresses during clean
              </label>

              <button
                type="button"
                onClick={handleCleanWithGemini}
                disabled={cleaning || examples.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#D99372] px-4 py-2.5 text-xs font-semibold text-[#0E0D12] hover:bg-[#E4A586] disabled:opacity-40 transition-colors"
              >
                <Filter className="w-3.5 h-3.5" />
                {cleaning ? 'Cleaning & scoring...' : 'Clean & Score Dataset'}
              </button>
            </div>

            <div className="pt-4 border-t border-white/8 space-y-2">
              <button
                type="button"
                onClick={handleExportJsonl}
                disabled={examples.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-white/12 px-3.5 py-2 text-xs font-medium text-[#F2EEE9] hover:bg-white/6 disabled:opacity-40 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Export aurelia_dataset.jsonl
              </button>
              <button
                type="button"
                onClick={handleExportLoraScript}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-white/12 px-3.5 py-2 text-xs font-medium text-[#D7CFC8] hover:bg-white/6 transition-colors"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                Download Unsloth train_lora.py
              </button>
            </div>
          </div>
        </div>

        {/* Curated Dataset Pairs Table / List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-[#F6F1EC]">
              Curated Conversation Pairs
            </h2>
            <span className="text-xs text-[#8E8680]">
              Up to 8 checked pairs steer {persona.name}&apos;s live voice &amp; tone right now
            </span>
          </div>

          {examples.length === 0 ? (
            <div className="rounded-xl border border-white/8 bg-[#141319] p-10 text-center">
              <p className="text-sm text-[#BDB5AE]">No training pairs in your dataset yet.</p>
              <p className="mt-1 text-xs text-[#8E8680]">
                Paste past conversation transcripts above, upload a chat export, or bookmark great turns directly from the Stage.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/8 border-y border-white/8">
              {examples.map((ex) => (
                <div key={ex.id} className="py-4 flex items-start gap-4">
                  <button
                    type="button"
                    onClick={() => toggleActive(ex.id)}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                      ex.activeInPrompt
                        ? 'border-[#D99372] bg-[#D99372] text-[#0E0D12]'
                        : 'border-white/20 bg-transparent text-transparent hover:border-white/40'
                    }`}
                    title={
                      ex.activeInPrompt
                        ? 'Active in live style prompt'
                        : 'Activate in live style prompt'
                    }
                    aria-label="Toggle active in live prompt"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div>
                      <span className="text-[11px] font-medium text-[#8E8680]">
                        {persona.userName || 'User'}:{' '}
                      </span>
                      <span className="text-sm text-[#D7CFC8]">{ex.userPrompt}</span>
                    </div>
                    <div>
                      <span className="text-[11px] font-medium text-[#D99372]">
                        {persona.name}:{' '}
                      </span>
                      <span className="text-sm text-[#F2EEE9]">{ex.assistantReply}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-[#8E8680] font-mono tabular-nums">
                      <span className="capitalize font-sans">{ex.emotion}</span>
                      <span aria-hidden="true">·</span>
                      <span>Score {ex.qualityScore}/5</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize font-sans">{ex.source}</span>
                      {ex.activeInPrompt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans text-[#D99372]">Active in live style</span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteExample(ex.id)}
                    className="p-2 text-[#8E8680] hover:text-red-300 rounded-md hover:bg-white/5 transition-colors shrink-0"
                    aria-label="Delete training pair"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
