'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Mic,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ChatMessage } from '@/lib/types';

interface ChatPanelProps {
  companionName: string;
  userName: string;
  messages: ChatMessage[];
  isStreaming: boolean;
  isSpeaking: boolean;
  isRecording: boolean;
  isTranscribing: boolean;
  autoSpeak: boolean;
  providerLabel: string;
  errorMessage: string | null;
  onDismissError: () => void;
  onSendMessage: (text: string) => void;
  onInterrupt: () => void;
  onToggleRecord: () => void;
  onToggleAutoSpeak: () => void;
  onSpeakMessage: (msg: ChatMessage) => void;
  onSaveTurnToTraining: (userMsg: string, assistantMsg: ChatMessage) => void;
  onExtractMemoriesNow: () => void;
  isExtractingMemories: boolean;
}

function formatTime(ts: number): string {
  if (!ts) return 'Ready';
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function ChatPanel({
  companionName,
  userName,
  messages,
  isStreaming,
  isSpeaking,
  isRecording,
  isTranscribing,
  autoSpeak,
  providerLabel,
  errorMessage,
  onDismissError,
  onSendMessage,
  onInterrupt,
  onToggleRecord,
  onToggleAutoSpeak,
  onSpeakMessage,
  onSaveTurnToTraining,
  onExtractMemoriesNow,
  isExtractingMemories,
}: ChatPanelProps) {
  const [draft, setDraft] = useState('');
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isStreaming]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isStreaming) return;
    setDraft('');
    onSendMessage(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <aside className="flex flex-col h-full bg-[#111015] border-l border-white/8">
      {/* Compact Conversation Header */}
      <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/8 shrink-0">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#F2EEE9] truncate">
            Conversation with {companionName}
          </p>
          <p className="text-xs text-[#8E8680] truncate">
            {providerLabel} · Private local memory
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExtractMemoriesNow}
            disabled={isExtractingMemories || messages.length < 2}
            className="px-2.5 py-1.5 text-xs text-[#BFB7B0] hover:text-[#F2EEE9] hover:bg-white/5 rounded-md transition-colors disabled:opacity-40 whitespace-nowrap"
            title="Extract durable facts and summarize this session into local memory"
          >
            {isExtractingMemories ? 'Saving memory...' : 'Sync memory'}
          </button>
          <button
            type="button"
            onClick={onToggleAutoSpeak}
            className={`p-2 rounded-md border transition-colors ${
              autoSpeak
                ? 'border-[#D99372]/40 bg-[#D99372]/12 text-[#F2C3AA]'
                : 'border-white/10 text-[#8E8680] hover:text-[#F2EEE9]'
            }`}
            title={autoSpeak ? 'Voice output enabled' : 'Voice output muted'}
            aria-label={autoSpeak ? 'Disable automatic voice' : 'Enable automatic voice'}
          >
            {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Inline Error Banner (never silent) */}
      {errorMessage && (
        <div className="mx-5 mt-3 rounded-lg border border-red-400/25 bg-red-950/35 px-3.5 py-2.5 text-xs text-red-200 flex items-start justify-between gap-3 shrink-0">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={onDismissError}
            className="text-red-300 hover:text-white underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Scrollable Message Thread */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-5 py-5 space-y-6"
      >
        {messages.map((msg, idx) => {
          const isUser = msg.role === 'user';
          const prevUser =
            !isUser && idx > 0 && messages[idx - 1].role === 'user'
              ? messages[idx - 1].content
              : null;

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              {/* Unboxed Metadata Line (Zero-Pill Discipline) */}
              <div className="mb-1.5 flex items-center gap-2 text-[11px] text-[#8E8680]">
                <span className="font-medium text-[#BDB5AE]">
                  {isUser ? userName || 'You' : companionName}
                </span>
                {!isUser && msg.emotion && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize text-[#D99372]">{msg.emotion}</span>
                  </>
                )}
                {!isUser && typeof msg.recalledCount === 'number' && msg.recalledCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {msg.recalledCount} memories recalled
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span suppressHydrationWarning className="font-mono tabular-nums">
                  {formatTime(msg.timestamp)}
                </span>
              </div>

              {/* Message Body */}
              <div
                className={`max-w-[90%] rounded-xl px-4 py-3 text-[14.5px] leading-relaxed whitespace-pre-wrap ${
                  isUser
                    ? 'bg-[#201D26] text-[#F5F1EC] border border-white/8'
                    : 'bg-[#17151C] text-[#EAE4DD] border border-white/6'
                }`}
              >
                {msg.content || (isStreaming ? '...' : '')}
              </div>

              {/* Subtle Functional Actions for Assistant Turns */}
              {!isUser && msg.content.trim().length > 0 && (
                <div className="mt-1.5 flex items-center gap-3 text-[11px] text-[#8E8680]">
                  <button
                    type="button"
                    onClick={() => onSpeakMessage(msg)}
                    className="inline-flex items-center gap-1 hover:text-[#F2EEE9] transition-colors"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Speak
                  </button>
                  {prevUser && (
                    <button
                      type="button"
                      onClick={() => {
                        onSaveTurnToTraining(prevUser, msg);
                        setSavedIds((prev) => ({ ...prev, [msg.id]: true }));
                      }}
                      className="inline-flex items-center gap-1 hover:text-[#F2EEE9] transition-colors"
                    >
                      {savedIds[msg.id] ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#D99372]" />
                          Added to dataset
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="w-3.5 h-3.5" />
                          Save to dataset
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Composer & Voice Controls */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-white/8 bg-[#131218] px-4 py-3.5 shrink-0"
      >
        {(isStreaming || isSpeaking) && (
          <div className="mb-2.5 flex items-center justify-between text-xs text-[#C7BEB6]">
            <span>
              {isStreaming
                ? `${companionName} is thinking...`
                : `${companionName} is speaking...`}
            </span>
            <button
              type="button"
              onClick={onInterrupt}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-[#F2EEE9] hover:bg-white/8 transition-colors"
            >
              <Square className="w-3 h-3 fill-current" />
              Interrupt
            </button>
          </div>
        )}

        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={onToggleRecord}
            disabled={isTranscribing}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              isRecording
                ? 'border-red-400/50 bg-red-500/20 text-red-200'
                : 'border-white/10 bg-[#1B1922] text-[#D7CFC8] hover:border-white/25 hover:text-white'
            }`}
            title={isRecording ? 'Stop recording and send' : 'Speak with microphone'}
            aria-label={isRecording ? 'Stop voice recording' : 'Start voice recording'}
          >
            {isRecording ? (
              <Square className="w-4 h-4 fill-current" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
          </button>

          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder={
              isRecording
                ? 'Listening... click stop when finished'
                : isTranscribing
                ? 'Transcribing voice...'
                : `Message ${companionName}...`
            }
            className="flex-1 resize-none rounded-lg border border-white/10 bg-[#18161E] px-3.5 py-2.5 text-sm text-[#F2EEE9] placeholder:text-[#7D7570] focus:border-[#D99372]/60 focus:outline-none min-h-[44px] max-h-28"
          />

          <button
            type="submit"
            disabled={!draft.trim() || isStreaming}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#D99372] text-[#0E0D12] hover:bg-[#E4A586] disabled:opacity-35 transition-colors"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </aside>
  );
}
