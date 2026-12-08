'use client';

import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { MemoryCategory, MemoryFact, SessionSummary } from '@/lib/types';

interface MemoryPanelProps {
  memories: MemoryFact[];
  summaries: SessionSummary[];
  isExtracting: boolean;
  onAddMemory: (content: string, category: MemoryCategory, importance: number) => void;
  onUpdateMemory: (id: string, content: string, category: MemoryCategory, importance: number) => void;
  onDeleteMemory: (id: string) => void;
  onDeleteSummary: (id: string) => void;
  onExtractNow: () => void;
}

const CATEGORIES: Array<'All' | MemoryCategory> = [
  'All',
  'Preference',
  'Fact',
  'Goal',
  'Relationship',
  'Event',
];

export default function MemoryPanel({
  memories,
  summaries,
  isExtracting,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
  onDeleteSummary,
  onExtractNow,
}: MemoryPanelProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'All' | MemoryCategory>('All');
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState<MemoryCategory>('Fact');
  const [newImportance, setNewImportance] = useState(4);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editCategory, setEditCategory] = useState<MemoryCategory>('Fact');
  const [editImportance, setEditImportance] = useState(3);

  const filteredMemories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return memories.filter((m) => {
      if (filter !== 'All' && m.category !== filter) return false;
      if (q && !m.content.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [memories, filter, search]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;
    onAddMemory(newContent.trim(), newCategory, newImportance);
    setNewContent('');
  };

  const beginEdit = (m: MemoryFact) => {
    setEditingId(m.id);
    setEditContent(m.content);
    setEditCategory(m.category);
    setEditImportance(m.importance);
  };

  const commitEdit = () => {
    if (!editingId || !editContent.trim()) return;
    onUpdateMemory(editingId, editContent.trim(), editCategory, editImportance);
    setEditingId(null);
  };

  return (
    <div className="h-full overflow-y-auto px-6 py-8 md:px-10">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/8 pb-6">
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-medium text-[#F6F1EC]">
              Long-Term Memory
            </h1>
            <p className="mt-2 text-sm text-[#9F9790] max-w-2xl">
              Stored privately in your browser. Relevant facts and session summaries are retrieved automatically on every turn to keep conversations continuous across sessions.
            </p>
          </div>
          <button
            type="button"
            onClick={onExtractNow}
            disabled={isExtracting}
            className="inline-flex items-center gap-2 rounded-lg bg-[#D99372] px-4 py-2 text-xs font-semibold text-[#0E0D12] hover:bg-[#E4A586] transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isExtracting ? 'animate-spin' : ''}`} />
            {isExtracting ? 'Analyzing conversation...' : 'Extract & Summarize Session'}
          </button>
        </div>

        {/* Add Memory Form */}
        <form
          onSubmit={handleAdd}
          className="rounded-xl border border-white/8 bg-[#141319] p-4 flex flex-col md:flex-row gap-3"
        >
          <input
            type="text"
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="Add a personal fact, preference, or goal for your companion to remember..."
            className="flex-1 rounded-lg border border-white/10 bg-[#1B1922] px-3.5 py-2.5 text-sm text-[#F2EEE9] placeholder:text-[#7D7570] focus:border-[#D99372]/60 focus:outline-none"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as MemoryCategory)}
            className="rounded-lg border border-white/10 bg-[#1B1922] px-3 py-2.5 text-xs text-[#F2EEE9] focus:border-[#D99372]/60 focus:outline-none"
          >
            {CATEGORIES.filter((c) => c !== 'All').map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={newImportance}
            onChange={(e) => setNewImportance(Number(e.target.value))}
            className="rounded-lg border border-white/10 bg-[#1B1922] px-3 py-2.5 text-xs text-[#F2EEE9] focus:border-[#D99372]/60 focus:outline-none"
          >
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                Priority {n}/5
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!newContent.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-white/8 px-4 py-2.5 text-xs font-medium text-[#F2EEE9] hover:bg-white/14 disabled:opacity-40 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Memory
          </button>
        </form>

        {/* Two-column layout: Stored Facts (left) + Session Summaries (right) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 pb-8">
          <div className="lg:col-span-2 space-y-4">
            {/* Search & Category Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#7D7570] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search stored facts..."
                  className="w-full rounded-lg border border-white/10 bg-[#141319] pl-9 pr-3 py-2 text-xs text-[#F2EEE9] placeholder:text-[#7D7570] focus:border-[#D99372]/60 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#141319] border border-white/8 overflow-x-auto">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilter(cat)}
                    className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                      filter === cat
                        ? 'bg-white/12 text-[#F6F1EC] font-medium'
                        : 'text-[#8E8680] hover:text-[#F2EEE9]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Fact List */}
            {filteredMemories.length === 0 ? (
              <div className="rounded-xl border border-white/8 bg-[#141319] p-8 text-center">
                <p className="text-sm text-[#BDB5AE]">No memories match this filter yet.</p>
                <p className="mt-1 text-xs text-[#8E8680]">
                  Chat naturally on the Stage or add key details above to build long-term recall.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/8 border-y border-white/8">
                {filteredMemories.map((fact) => {
                  const isEditing = editingId === fact.id;
                  return (
                    <div key={fact.id} className="py-4 flex items-start justify-between gap-4">
                      {isEditing ? (
                        <div className="flex-1 space-y-2.5">
                          <textarea
                            rows={2}
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            className="w-full rounded-lg border border-[#D99372]/50 bg-[#1B1922] px-3 py-2 text-sm text-[#F2EEE9] focus:outline-none"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={editCategory}
                              onChange={(e) =>
                                setEditCategory(e.target.value as MemoryCategory)
                              }
                              className="rounded-md border border-white/10 bg-[#1B1922] px-2.5 py-1 text-xs text-[#F2EEE9]"
                            >
                              {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                            <select
                              value={editImportance}
                              onChange={(e) => setEditImportance(Number(e.target.value))}
                              className="rounded-md border border-white/10 bg-[#1B1922] px-2.5 py-1 text-xs text-[#F2EEE9]"
                            >
                              {[5, 4, 3, 2, 1].map((n) => (
                                <option key={n} value={n}>
                                  Priority {n}/5
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={commitEdit}
                              className="inline-flex items-center gap-1 rounded-md bg-[#D99372] px-3 py-1 text-xs font-semibold text-[#0E0D12]"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs text-[#9F9790] hover:text-white"
                            >
                              <X className="w-3.5 h-3.5" />
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="min-w-0">
                            <p className="text-sm text-[#F2EEE9] leading-relaxed">
                              {fact.content}
                            </p>
                            <div className="mt-1.5 flex items-center gap-2 text-xs text-[#8E8680]">
                              <span className="text-[#D99372]">{fact.category}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                Priority {fact.importance}/5
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="capitalize">{fact.source}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => beginEdit(fact)}
                              className="p-2 text-[#8E8680] hover:text-[#F2EEE9] rounded-md hover:bg-white/5 transition-colors"
                              aria-label="Edit memory"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteMemory(fact.id)}
                              className="p-2 text-[#8E8680] hover:text-red-300 rounded-md hover:bg-white/5 transition-colors"
                              aria-label="Delete memory"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Session Summaries Column */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-[#F6F1EC]">Session Summaries</h2>
              <span className="text-xs font-mono tabular-nums text-[#8E8680]">
                {summaries.length} saved
              </span>
            </div>

            {summaries.length === 0 ? (
              <div className="rounded-xl border border-white/8 bg-[#141319] p-5 text-xs text-[#8E8680] leading-relaxed">
                Click &ldquo;Extract &amp; Summarize Session&rdquo; after a conversation to archive a compact episodic summary here.
              </div>
            ) : (
              <div className="space-y-3">
                {summaries.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-white/8 bg-[#141319] p-4 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-[#F2EEE9]">{s.title}</p>
                      <button
                        type="button"
                        onClick={() => onDeleteSummary(s.id)}
                        className="text-[#7D7570] hover:text-red-300 p-1"
                        aria-label="Delete session summary"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-[#B5ADA6] leading-relaxed">{s.summary}</p>
                    <p
                      suppressHydrationWarning
                      className="text-[11px] font-mono tabular-nums text-[#7D7570] pt-1"
                    >
                      {s.createdAt ? new Date(s.createdAt).toLocaleDateString() : 'Today'} · {s.turnCount} turns
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
