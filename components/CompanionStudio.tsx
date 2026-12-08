'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { motion } from 'motion/react';
import {
  ChatMessage,
  CompanionBackup,
  Emotion,
  MemoryCategory,
  MemoryFact,
  ModelConfig,
  PersonaProfile,
  TrainingExample,
  VoiceName,
  WellbeingConfig,
  WorkspaceTab,
} from '@/lib/types';
import {
  createBackupObject,
  getDefaultState,
  loadState,
  parseEmotionPrefix,
  PersistedState,
  retrieveRelevantMemories,
  saveState,
  wipeAllState,
} from '@/lib/storage';
import { CompanionAudioEngine, VisemeSample } from '@/lib/audioEngine';
import AvatarViewport from './avatar/AvatarViewport';
import ChatPanel from './ChatPanel';
import PersonaPanel from './PersonaPanel';
import MemoryPanel from './MemoryPanel';
import TrainingPanel from './TrainingPanel';
import PrivacyPanel from './PrivacyPanel';

const NAV_TABS: { id: WorkspaceTab; label: string }[] = [
  { id: 'stage', label: 'Stage' },
  { id: 'persona', label: 'Persona' },
  { id: 'memory', label: 'Memory' },
  { id: 'training', label: 'Training' },
  { id: 'privacy', label: 'Privacy' },
];

export default function CompanionStudio() {
  const [state, setState] = useState<PersistedState>(() => getDefaultState());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('stage');

  const [emotion, setEmotion] = useState<Emotion>('warm');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isExtractingMemories, setIsExtractingMemories] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [breakReminderVisible, setBreakReminderVisible] = useState(false);

  const audioEngineRef = useRef<CompanionAudioEngine | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const turnsSinceExtractRef = useRef(0);
  const stateRef = useRef(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Hydrate persisted state from localStorage on client mount
  useEffect(() => {
    const id = window.setTimeout(() => {
      const loaded = loadState();
      setState(loaded);
      const lastAssistant = [...loaded.messages]
        .reverse()
        .find((m) => m.role === 'assistant' && m.emotion);
      if (lastAssistant?.emotion) {
        setEmotion(lastAssistant.emotion);
      }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  // Persist every state change locally
  useEffect(() => {
    if (!hydrated) return;
    saveState(state);
  }, [state, hydrated]);

  // Initialize Web Audio lip-sync playback engine
  useEffect(() => {
    const engine = new CompanionAudioEngine();
    audioEngineRef.current = engine;
    return () => {
      engine.dispose();
      audioEngineRef.current = null;
    };
  }, []);

  // Optional gentle session-length wellbeing reminder (never fires on load)
  useEffect(() => {
    const mins = state.wellbeing.sessionReminderMinutes;
    if (!mins || mins <= 0) return;
    const timer = window.setTimeout(() => {
      setBreakReminderVisible(true);
    }, mins * 60 * 1000);
    return () => window.clearTimeout(timer);
  }, [state.wellbeing.sessionReminderMinutes]);

  const getVisemeSample = useCallback((): VisemeSample => {
    return audioEngineRef.current?.getVisemeSample() ?? { open: 0, round: 0, wide: 0 };
  }, []);

  // Interrupt any active generation or voice playback immediately (PRD F5)
  const handleInterrupt = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    audioEngineRef.current?.interrupt();
    setIsStreaming(false);
    setIsSpeaking(false);
  }, []);

  // Synthesize speech via Gemini 3.8 TTS and animate 3D lip-sync
  const speakText = useCallback(
    async (
      text: string,
      speakEmotion: Emotion,
      overrideVoice?: VoiceName,
      overrideStyle?: string
    ) => {
      const clean = text.trim();
      if (!clean) return;
      const currentPersona = stateRef.current.persona;
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: clean,
            voiceName: overrideVoice ?? currentPersona.voiceName,
            voiceStyle: overrideStyle ?? currentPersona.voiceStyle,
            emotion: speakEmotion,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMessage(data.error || 'Voice synthesis failed.');
          return;
        }
        if (data.audioBase64 && audioEngineRef.current) {
          await audioEngineRef.current.playBase64Wav(
            data.audioBase64,
            () => setIsSpeaking(true),
            () => setIsSpeaking(false)
          );
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setErrorMessage('Could not play synthesized voice audio.');
        }
        setIsSpeaking(false);
      }
    },
    []
  );

  // Extract durable personal facts & session summary into local memory
  const extractMemories = useCallback(async (includeSummary = false) => {
    const snap = stateRef.current;
    if (snap.messages.length < 2) return;
    setIsExtractingMemories(true);
    try {
      const res = await fetch('/api/memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: snap.messages,
          existingMemories: snap.memories,
          personaName: snap.persona.name,
          userName: snap.persona.userName,
          includeSummary,
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const now = Date.now();
      const incomingFacts: MemoryFact[] = (data.facts ?? []).map(
        (f: { content: string; category: MemoryCategory; importance: number }, i: number) => ({
          id: `mem-${now}-${i}`,
          content: f.content,
          category: f.category,
          importance: f.importance,
          createdAt: now,
          source: 'extracted' as const,
        })
      );

      setState((prev) => {
        // Deduplicate near-identical facts
        const existingLower = new Set(prev.memories.map((m) => m.content.toLowerCase()));
        const uniqueNew = incomingFacts.filter(
          (f) => !existingLower.has(f.content.toLowerCase())
        );

        const nextSummaries = data.summary
          ? [
              {
                id: `sum-${now}`,
                title: data.summary.title,
                summary: data.summary.summary,
                createdAt: now,
                turnCount: prev.messages.length,
              },
              ...prev.summaries,
            ]
          : prev.summaries;

        return {
          ...prev,
          memories: [...uniqueNew, ...prev.memories],
          summaries: nextSummaries,
        };
      });
    } catch {
      // Background memory sync failure is non-fatal
    } finally {
      setIsExtractingMemories(false);
    }
  }, []);

  // Core streaming chat turn with memory retrieval, emotion parsing, and TTS lip-sync
  const handleSendMessage = useCallback(
    async (userText: string) => {
      const trimmed = userText.trim();
      if (!trimmed) return;

      handleInterrupt();
      setErrorMessage(null);

      const snap = stateRef.current;
      const recalled = retrieveRelevantMemories(trimmed, snap.memories, 8);
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: trimmed,
        timestamp: Date.now(),
      };
      const assistantId = `a-${Date.now() + 1}`;
      const placeholderAssistant: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        emotion: 'thoughtful',
        timestamp: Date.now(),
        recalledCount: recalled.length,
      };

      const nextHistory = [...snap.messages, userMsg];
      setState((prev) => ({
        ...prev,
        messages: [...prev.messages, userMsg, placeholderAssistant],
      }));
      setEmotion('thoughtful');
      setIsStreaming(true);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      let rawAccumulated = '';
      let detectedEmotion: Emotion = 'warm';
      let cleanFinal = '';

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            messages: nextHistory,
            persona: snap.persona,
            memories: recalled,
            summaries: snap.summaries,
            trainingExamples: snap.trainingExamples,
            modelConfig: snap.modelConfig,
            wellbeing: snap.wellbeing,
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({ error: 'Chat request failed.' }));
          setErrorMessage(errData.error || `Request failed (${res.status}).`);
          setState((prev) => ({
            ...prev,
            messages: prev.messages.filter((m) => m.id !== assistantId),
          }));
          setIsStreaming(false);
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) {
          throw new Error('Streaming response body unavailable.');
        }

        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          rawAccumulated += decoder.decode(value, { stream: true });

          const parsed = parseEmotionPrefix(rawAccumulated);
          if (parsed.emotion) {
            detectedEmotion = parsed.emotion;
            setEmotion(parsed.emotion);
          }
          // Hold back partial "[emotion:..." header while streaming the first ~22 chars
          const displayBody =
            rawAccumulated.startsWith('[') && !rawAccumulated.includes(']')
              ? ''
              : parsed.cleanText;
          cleanFinal = displayBody;

          setState((prev) => ({
            ...prev,
            messages: prev.messages.map((m) =>
              m.id === assistantId
                ? { ...m, content: displayBody, emotion: detectedEmotion }
                : m
            ),
          }));
        }

        setIsStreaming(false);
        abortControllerRef.current = null;

        // Speak reply with 3D lip-sync if auto-speak is enabled
        if (cleanFinal.trim() && stateRef.current.modelConfig.autoSpeak) {
          void speakText(cleanFinal, detectedEmotion);
        }

        // Background durable memory extraction every 3 user turns
        turnsSinceExtractRef.current += 1;
        if (
          stateRef.current.modelConfig.autoExtractMemory &&
          turnsSinceExtractRef.current >= 3
        ) {
          turnsSinceExtractRef.current = 0;
          void extractMemories(false);
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          setIsStreaming(false);
          return;
        }
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to reach chat backend.'
        );
        setIsStreaming(false);
      }
    },
    [handleInterrupt, speakText, extractMemories]
  );

  // Voice Input Recording -> Gemini 3.5 Transcribe -> Send Message
  const handleToggleRecord = useCallback(async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    // Interruption: stop companion speaking immediately when user starts talking
    handleInterrupt();
    setErrorMessage(null);

    if (activeTab !== 'stage') {
      setActiveTab('stage');
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';

      const recorder = new MediaRecorder(stream, { mimeType });
      recordedChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        if (blob.size < 400) return;

        setIsTranscribing(true);
        try {
          const buffer = await blob.arrayBuffer();
          const bytes = new Uint8Array(buffer);
          let binary = '';
          const chunkSize = 0x8000;
          for (let i = 0; i < bytes.length; i += chunkSize) {
            binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
          }
          const audioBase64 = window.btoa(binary);

          const res = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64,
              mimeType: mimeType.split(';')[0],
              language: stateRef.current.persona.language,
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            setErrorMessage(data.error || 'Voice transcription failed.');
            return;
          }
          if (data.transcript?.trim()) {
            void handleSendMessage(data.transcript.trim());
          }
        } catch {
          setErrorMessage('Could not transcribe voice input.');
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setEmotion('curious');
    } catch {
      setErrorMessage(
        'Microphone access was denied or unavailable. Check browser permissions or type below.'
      );
    }
  }, [isRecording, activeTab, handleInterrupt, handleSendMessage]);

  const handleSaveTurnToTraining = useCallback(
    (userPrompt: string, assistantMsg: ChatMessage) => {
      setState((prev) => {
        const exists = prev.trainingExamples.some(
          (ex) =>
            ex.userPrompt === userPrompt && ex.assistantReply === assistantMsg.content
        );
        if (exists) return prev;
        const item: TrainingExample = {
          id: `trn-${Date.now()}`,
          userPrompt,
          assistantReply: assistantMsg.content,
          emotion: assistantMsg.emotion ?? 'warm',
          qualityScore: 5,
          activeInPrompt: true,
          source: 'chat',
          createdAt: Date.now(),
        };
        return {
          ...prev,
          trainingExamples: [item, ...prev.trainingExamples],
        };
      });
    },
    []
  );

  const handleExportBackup = useCallback(() => {
    const backup = createBackupObject(stateRef.current);
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aurelia-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  const handleImportBackup = useCallback((backup: CompanionBackup) => {
    setState({
      persona: backup.persona,
      messages: backup.messages,
      memories: backup.memories ?? [],
      summaries: backup.summaries ?? [],
      trainingExamples: backup.trainingExamples ?? [],
      modelConfig: backup.modelConfig ?? getDefaultState().modelConfig,
      wellbeing: backup.wellbeing ?? getDefaultState().wellbeing,
    });
  }, []);

  const handleDeleteAllData = useCallback(() => {
    handleInterrupt();
    wipeAllState();
    setState(getDefaultState());
    setEmotion('warm');
  }, [handleInterrupt]);

  const showViewportSplit = activeTab === 'stage' || activeTab === 'persona';
  const providerLabel =
    state.modelConfig.provider === 'ollama'
      ? `Ollama · ${state.modelConfig.ollamaModel}`
      : 'Gemini 4 Hydrogen';

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#0B0B0F] text-[#F2EEE9]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="flex items-center justify-between gap-8 px-6 h-16 border-b border-white/8 bg-[#0E0D12] shrink-0">
        {/* Zone 1: Single Wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('stage')}
          className="font-display text-2xl font-medium tracking-wide text-[#F6F1EC] whitespace-nowrap shrink-0 hover:text-[#E8CFC0] transition-colors"
        >
          Aurelia
        </button>

        {/* Zone 2: 5 Single-Line Navigation Links */}
        <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Primary">
          {NAV_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative py-2 text-sm transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[#F6F1EC] font-medium'
                    : 'text-[#9F9790] hover:text-[#EAE4DD]'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute left-0 right-0 bottom-0 h-[1.5px] bg-[#D99372]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => void handleToggleRecord()}
            disabled={isTranscribing}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isRecording
                ? 'bg-red-500 text-white hover:bg-red-600'
                : 'bg-[#D99372] text-[#0E0D12] hover:bg-[#E4A586]'
            }`}
          >
            {isRecording ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop Voice
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5" />
                {isTranscribing ? 'Transcribing...' : 'Talk Now'}
              </>
            )}
          </button>
        </div>
      </header>

      {/* Optional Gentle Session Reminder (only after configured session duration) */}
      {breakReminderVisible && state.wellbeing.sessionReminderMinutes > 0 && (
        <div className="flex items-center justify-between gap-4 px-6 py-2.5 bg-[#1B171D] border-b border-white/8 text-xs text-[#E8CFC0] shrink-0">
          <span>
            You have been in this session for {state.wellbeing.sessionReminderMinutes} minutes. Consider taking a short break, stretching, or connecting with friends offline.
          </span>
          <button
            type="button"
            onClick={() => setBreakReminderVisible(false)}
            className="text-[#D99372] hover:underline whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Studio Body */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Persistent 3D Avatar Viewport (mounted once so WebGL never reloads when switching tabs) */}
        <div
          className={
            activeTab === 'stage'
              ? 'relative h-[46vh] lg:h-full lg:w-[60%] shrink-0'
              : activeTab === 'persona'
              ? 'relative hidden lg:block lg:h-full lg:w-[40%] shrink-0 border-r border-white/8'
              : 'hidden'
          }
        >
          <AvatarViewport
            companionName={state.persona.name}
            appearance={state.persona.appearance}
            emotion={emotion}
            onSelectEmotion={setEmotion}
            isSpeaking={isSpeaking}
            isListening={isRecording}
            getVisemeSample={getVisemeSample}
          />
        </div>

        {/* Active Right / Full Workspace */}
        <motion.div
          key={activeTab}
          initial={{ opacity: 0.92, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
          className={`flex-1 min-h-0 min-w-0 ${
            showViewportSplit ? 'h-[54vh] lg:h-full' : 'h-full'
          }`}
        >
          {activeTab === 'stage' && (
            <ChatPanel
              companionName={state.persona.name}
              userName={state.persona.userName}
              messages={state.messages}
              isStreaming={isStreaming}
              isSpeaking={isSpeaking}
              isRecording={isRecording}
              isTranscribing={isTranscribing}
              autoSpeak={state.modelConfig.autoSpeak}
              providerLabel={providerLabel}
              errorMessage={errorMessage}
              onDismissError={() => setErrorMessage(null)}
              onSendMessage={(text) => void handleSendMessage(text)}
              onInterrupt={handleInterrupt}
              onToggleRecord={() => void handleToggleRecord()}
              onToggleAutoSpeak={() =>
                setState((prev) => ({
                  ...prev,
                  modelConfig: {
                    ...prev.modelConfig,
                    autoSpeak: !prev.modelConfig.autoSpeak,
                  },
                }))
              }
              onSpeakMessage={(msg) =>
                void speakText(msg.content, msg.emotion ?? 'warm')
              }
              onSaveTurnToTraining={handleSaveTurnToTraining}
              onExtractMemoriesNow={() => void extractMemories(true)}
              isExtractingMemories={isExtractingMemories}
            />
          )}

          {activeTab === 'persona' && (
            <PersonaPanel
              persona={state.persona}
              modelConfig={state.modelConfig}
              onUpdatePersona={(persona: PersonaProfile) =>
                setState((prev) => ({ ...prev, persona }))
              }
              onUpdateModelConfig={(modelConfig: ModelConfig) =>
                setState((prev) => ({ ...prev, modelConfig }))
              }
              onPreviewVoice={async (voiceName, voiceStyle) => {
                setEmotion('warm');
                await speakText(
                  `Hi ${state.persona.userName || 'there'}, I'm ${state.persona.name}. How does this voice sound to you?`,
                  'warm',
                  voiceName,
                  voiceStyle
                );
              }}
            />
          )}

          {activeTab === 'memory' && (
            <MemoryPanel
              memories={state.memories}
              summaries={state.summaries}
              isExtracting={isExtractingMemories}
              onAddMemory={(content, category, importance) =>
                setState((prev) => ({
                  ...prev,
                  memories: [
                    {
                      id: `mem-${Date.now()}`,
                      content,
                      category,
                      importance,
                      createdAt: Date.now(),
                      source: 'manual',
                    },
                    ...prev.memories,
                  ],
                }))
              }
              onUpdateMemory={(id, content, category, importance) =>
                setState((prev) => ({
                  ...prev,
                  memories: prev.memories.map((m) =>
                    m.id === id ? { ...m, content, category, importance } : m
                  ),
                }))
              }
              onDeleteMemory={(id) =>
                setState((prev) => ({
                  ...prev,
                  memories: prev.memories.filter((m) => m.id !== id),
                }))
              }
              onDeleteSummary={(id) =>
                setState((prev) => ({
                  ...prev,
                  summaries: prev.summaries.filter((s) => s.id !== id),
                }))
              }
              onExtractNow={() => void extractMemories(true)}
            />
          )}

          {activeTab === 'training' && (
            <TrainingPanel
              persona={state.persona}
              messages={state.messages}
              examples={state.trainingExamples}
              onSetExamples={(trainingExamples) =>
                setState((prev) => ({ ...prev, trainingExamples }))
              }
            />
          )}

          {activeTab === 'privacy' && (
            <PrivacyPanel
              wellbeing={state.wellbeing}
              stats={{
                messageCount: state.messages.length,
                memoryCount: state.memories.length,
                summaryCount: state.summaries.length,
                trainingCount: state.trainingExamples.length,
              }}
              onUpdateWellbeing={(wellbeing: WellbeingConfig) =>
                setState((prev) => ({ ...prev, wellbeing }))
              }
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onDeleteAllData={handleDeleteAllData}
            />
          )}
        </motion.div>
      </main>
    </div>
  );
}
