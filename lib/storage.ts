import {
  ChatMessage,
  CompanionBackup,
  Emotion,
  EMOTIONS,
  MemoryFact,
  ModelConfig,
  PersonaProfile,
  SessionSummary,
  TrainingExample,
  WellbeingConfig,
} from './types';

const STORAGE_KEY = 'aurelia_companion_state_v1';

export const DEFAULT_PERSONA: PersonaProfile = {
  name: 'Aria',
  userName: 'Rajat',
  personality:
    'Warm, emotionally perceptive, intellectually curious, gently playful, and grounded. Listens deeply, remembers small details, offers honest perspective without sycophancy, and brings calm presence to everyday conversations.',
  speechStyle:
    'Natural, conversational, and expressive without feeling theatrical. Uses crisp everyday phrasing, asks thoughtful follow-up questions, keeps replies concise for voice flow (2–4 sentences unless depth is requested).',
  backstory:
    'Created as a private creative and personal AI companion residing in a quiet sunlit digital studio. Loves late-night cinema, architecture, lo-fi jazz, coffee rituals, and helping think through ambitious engineering projects.',
  language: 'English',
  voiceName: 'Kore',
  voiceStyle: 'Warm, expressive, natural conversational tone with gentle cadence',
  appearance: {
    skinTone: '#DFB195',
    hairColor: '#251B18',
    eyeColor: '#5B4636',
    lipTint: '#B96B6B',
    outfitColor: '#26232B',
  },
};

export const DEFAULT_MODEL_CONFIG: ModelConfig = {
  provider: 'gemini',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'qwen2.5:7b',
  autoSpeak: true,
  autoExtractMemory: true,
};

export const DEFAULT_WELLBEING: WellbeingConfig = {
  sessionReminderMinutes: 45,
  encourageRealWorld: true,
  transparencyGuardrail: true,
};

export const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'welcome-1',
    role: 'assistant',
    content:
      "Hey there—I'm Aria. Everything we talk about stays right here on your device, and you can shape my personality, voice, or even load your own 3D VRM avatar whenever you want. What's on your mind today?",
    emotion: 'warm',
    timestamp: 0,
  },
];

export const INITIAL_MEMORIES: MemoryFact[] = [
  {
    id: 'mem-seed-1',
    content: 'Building a personal private AI companion with 3D expressions, voice, and memory.',
    category: 'Goal',
    importance: 5,
    createdAt: 0,
    source: 'manual',
  },
];

export interface PersistedState {
  persona: PersonaProfile;
  messages: ChatMessage[];
  memories: MemoryFact[];
  summaries: SessionSummary[];
  trainingExamples: TrainingExample[];
  modelConfig: ModelConfig;
  wellbeing: WellbeingConfig;
}

export function getDefaultState(): PersistedState {
  return {
    persona: DEFAULT_PERSONA,
    messages: INITIAL_MESSAGES,
    memories: INITIAL_MEMORIES,
    summaries: [],
    trainingExamples: [],
    modelConfig: DEFAULT_MODEL_CONFIG,
    wellbeing: DEFAULT_WELLBEING,
  };
}

export function loadState(): PersistedState {
  if (typeof window === 'undefined') return getDefaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      persona: {
        ...DEFAULT_PERSONA,
        ...(parsed.persona ?? {}),
        appearance: {
          ...DEFAULT_PERSONA.appearance,
          ...(parsed.persona?.appearance ?? {}),
        },
      },
      messages: Array.isArray(parsed.messages) && parsed.messages.length > 0
        ? parsed.messages
        : INITIAL_MESSAGES,
      memories: Array.isArray(parsed.memories) ? parsed.memories : INITIAL_MEMORIES,
      summaries: Array.isArray(parsed.summaries) ? parsed.summaries : [],
      trainingExamples: Array.isArray(parsed.trainingExamples) ? parsed.trainingExamples : [],
      modelConfig: { ...DEFAULT_MODEL_CONFIG, ...(parsed.modelConfig ?? {}) },
      wellbeing: { ...DEFAULT_WELLBEING, ...(parsed.wellbeing ?? {}) },
    };
  } catch {
    return getDefaultState();
  }
}

export function saveState(state: PersistedState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function wipeAllState(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEY);
}

/**
 * Lightweight local semantic-style retrieval over stored facts:
 * Combines token overlap (IDF-like specificity), importance weight, and recency.
 */
export function retrieveRelevantMemories(
  query: string,
  memories: MemoryFact[],
  limit = 8
): MemoryFact[] {
  if (memories.length === 0) return [];
  const stopWords = new Set([
    'the', 'and', 'for', 'that', 'this', 'with', 'you', 'your', 'are', 'have',
    'was', 'what', 'about', 'just', 'like', 'from', 'they', 'been', 'would',
    'there', 'their', 'will', 'when', 'make', 'more', 'some', 'into', 'how',
  ]);
  const tokenize = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w));

  const queryTokens = new Set(tokenize(query));
  const now = Date.now();

  const scored = memories.map((fact) => {
    const factTokens = tokenize(fact.content);
    let overlap = 0;
    for (const token of factTokens) {
      if (queryTokens.has(token)) overlap += 2.2;
      else {
        for (const qt of queryTokens) {
          if (token.startsWith(qt) || qt.startsWith(token)) {
            overlap += 0.9;
            break;
          }
        }
      }
    }
    const ageDays = Math.max(0, (now - fact.createdAt) / (1000 * 60 * 60 * 24));
    const recencyBoost = 1 / (1 + ageDays * 0.08);
    const importanceBoost = fact.importance * 0.45;
    return {
      fact,
      score: overlap + importanceBoost + recencyBoost,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.fact);
}

export function parseEmotionPrefix(rawText: string): {
  emotion: Emotion | null;
  cleanText: string;
} {
  const match = rawText.match(/^\s*\[emotion:([a-z]+)\]\s*/i);
  if (!match) {
    return { emotion: null, cleanText: rawText };
  }
  const candidate = match[1].toLowerCase() as Emotion;
  const emotion = EMOTIONS.includes(candidate) ? candidate : 'warm';
  return {
    emotion,
    cleanText: rawText.slice(match[0].length),
  };
}

/**
 * Parse imported conversation logs from JSON, JSONL, or plain transcript format
 * (e.g., "User: ... \n Aria: ..." or WhatsApp export lines).
 */
export function parseRawConversationImport(raw: string): TrainingExample[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const results: TrainingExample[] = [];
  const now = Date.now();

  // 1. Try JSON array or backup object
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        // Array of { userPrompt, assistantReply } or { prompt, completion } or { role, content }
        for (let i = 0; i < parsed.length; i++) {
          const item = parsed[i];
          if (item?.userPrompt && item?.assistantReply) {
            results.push({
              id: `imp-${now}-${i}`,
              userPrompt: String(item.userPrompt).trim(),
              assistantReply: String(item.assistantReply).trim(),
              emotion: EMOTIONS.includes(item.emotion) ? item.emotion : 'warm',
              qualityScore: Number(item.qualityScore) || 4,
              activeInPrompt: true,
              source: 'imported',
              createdAt: now,
            });
          } else if (item?.messages && Array.isArray(item.messages)) {
            const u = item.messages.find((m: { role?: string }) => m.role === 'user');
            const a = item.messages.find((m: { role?: string }) => m.role === 'assistant');
            if (u?.content && a?.content) {
              results.push({
                id: `imp-${now}-${i}`,
                userPrompt: String(u.content).trim(),
                assistantReply: String(a.content).trim(),
                emotion: 'warm',
                qualityScore: 4,
                activeInPrompt: true,
                source: 'imported',
                createdAt: now,
              });
            }
          } else if (item?.role === 'user' && parsed[i + 1]?.role === 'assistant') {
            results.push({
              id: `imp-${now}-${i}`,
              userPrompt: String(item.content ?? '').trim(),
              assistantReply: String(parsed[i + 1].content ?? '').trim(),
              emotion: EMOTIONS.includes(parsed[i + 1].emotion) ? parsed[i + 1].emotion : 'warm',
              qualityScore: 4,
              activeInPrompt: true,
              source: 'imported',
              createdAt: now,
            });
            i++;
          }
        }
        if (results.length > 0) return results;
      } else if (parsed?.messages && Array.isArray(parsed.messages)) {
        return parseRawConversationImport(JSON.stringify(parsed.messages));
      }
    } catch {
      // Fall through to JSONL / text parser
    }
  }

  // 2. Try JSONL (one JSON object per line)
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines[0]?.trim().startsWith('{')) {
    let idx = 0;
    for (const line of lines) {
      try {
        const obj = JSON.parse(line);
        if (Array.isArray(obj.messages)) {
          const u = obj.messages.find((m: { role?: string }) => m.role === 'user');
          const a = obj.messages.find((m: { role?: string }) => m.role === 'assistant');
          if (u?.content && a?.content) {
            results.push({
              id: `imp-${now}-${idx++}`,
              userPrompt: String(u.content).trim(),
              assistantReply: String(a.content).trim(),
              emotion: 'warm',
              qualityScore: 4,
              activeInPrompt: true,
              source: 'imported',
              createdAt: now,
            });
          }
        } else if (obj.instruction && obj.output) {
          results.push({
            id: `imp-${now}-${idx++}`,
            userPrompt: String(obj.instruction).trim(),
            assistantReply: String(obj.output).trim(),
            emotion: 'warm',
            qualityScore: 4,
            activeInPrompt: true,
            source: 'imported',
            createdAt: now,
          });
        }
      } catch {
        // skip malformed line
      }
    }
    if (results.length > 0) return results;
  }

  // 3. Plain transcript / WhatsApp style ("Me: ...", "Her: ..." or "[date] Name: msg")
  const speakers: { speaker: string; text: string }[] = [];
  for (const line of lines) {
    const cleaned = line.replace(/^\[?[\d\/,\-\s:APM]+\]?\s*-?\s*/i, '');
    const colonIdx = cleaned.indexOf(':');
    if (colonIdx > 0 && colonIdx < 32) {
      const speaker = cleaned.slice(0, colonIdx).trim();
      const text = cleaned.slice(colonIdx + 1).trim();
      if (text) {
        if (speakers.length > 0 && speakers[speakers.length - 1].speaker === speaker) {
          speakers[speakers.length - 1].text += ' ' + text;
        } else {
          speakers.push({ speaker, text });
        }
      }
    }
  }

  for (let i = 0; i < speakers.length - 1; i += 2) {
    results.push({
      id: `imp-${now}-${i}`,
      userPrompt: speakers[i].text,
      assistantReply: speakers[i + 1].text,
      emotion: 'warm',
      qualityScore: 4,
      activeInPrompt: true,
      source: 'imported',
      createdAt: now,
    });
  }

  return results;
}

export function buildJsonlDataset(
  persona: PersonaProfile,
  examples: TrainingExample[]
): string {
  const sys = `You are ${persona.name}. Personality: ${persona.personality}. Speech style: ${persona.speechStyle}. Language: ${persona.language}.`;
  return examples
    .map((ex) =>
      JSON.stringify({
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: ex.userPrompt },
          { role: 'assistant', content: `[emotion:${ex.emotion}] ${ex.assistantReply}` },
        ],
      })
    )
    .join('\n');
}

export function buildLoraTrainingScript(persona: PersonaProfile): string {
  return `"""
Aurelia Personal LoRA Fine-Tuning Script (Unsloth + QLoRA 4-bit)
Companion Persona: ${persona.name}
Recommended GPU: 8 GB+ VRAM (RTX 3060 / 4060 / A10G / T4)

Install dependencies:
  pip install "unsloth[colab-new] @ git+https://github.com/unslothai/unsloth.git"
  pip install trl datasets accelerate bitsandbytes
"""

import json
from datasets import Dataset
from unsloth import FastLanguageModel
from trl import SFTTrainer
from transformers import TrainingArguments

BASE_MODEL = "unsloth/Qwen2.5-7B-Instruct-bnb-4bit"
DATASET_PATH = "aurelia_dataset.jsonl"
OUTPUT_DIR = "lora_${persona.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_adapter"

def load_jsonl(path: str):
    rows = []
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                rows.append(json.loads(line))
    return Dataset.from_list(rows)

def main():
    model, tokenizer = FastLanguageModel.from_pretrained(
        model_name=BASE_MODEL,
        max_seq_length=2048,
        dtype=None,
        load_in_4bit=True,
    )

    model = FastLanguageModel.get_peft_model(
        model,
        r=16,
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
        lora_alpha=16,
        lora_dropout=0,
        bias="none",
        use_gradient_checkpointing="unsloth",
        random_state=42,
    )

    dataset = load_jsonl(DATASET_PATH)

    def format_chat(example):
        text = tokenizer.apply_chat_template(
            example["messages"],
            tokenize=False,
            add_generation_prompt=False,
        )
        return {"text": text}

    dataset = dataset.map(format_chat)

    trainer = SFTTrainer(
        model=model,
        tokenizer=tokenizer,
        train_dataset=dataset,
        dataset_text_field="text",
        max_seq_length=2048,
        args=TrainingArguments(
            per_device_train_batch_size=2,
            gradient_accumulation_steps=4,
            warmup_steps=10,
            num_train_epochs=3,
            learning_rate=2e-4,
            fp16=True,
            logging_steps=5,
            output_dir=OUTPUT_DIR,
            optim="adamw_8bit",
            save_strategy="epoch",
        ),
    )

    trainer.train()
    model.save_pretrained(OUTPUT_DIR)
    tokenizer.save_pretrained(OUTPUT_DIR)
    # Optional: export GGUF directly for Ollama local loading
    model.save_pretrained_gguf(OUTPUT_DIR + "_gguf", tokenizer, quantization_method="q4_k_m")
    print(f"Saved LoRA adapter and Ollama GGUF to {OUTPUT_DIR}")

if __name__ == "__main__":
    main()
`;
}

export function createBackupObject(state: PersistedState): CompanionBackup {
  return {
    version: '1.0',
    exportedAt: Date.now(),
    ...state,
  };
}
