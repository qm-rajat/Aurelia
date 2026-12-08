export type Emotion =
  | 'neutral'
  | 'happy'
  | 'warm'
  | 'curious'
  | 'thoughtful'
  | 'surprised'
  | 'empathetic'
  | 'playful';

export const EMOTIONS: Emotion[] = [
  'neutral',
  'happy',
  'warm',
  'curious',
  'thoughtful',
  'surprised',
  'empathetic',
  'playful',
];

export type VoiceName = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';

export type LanguageMode = 'English' | 'Hindi' | 'Hinglish';

export type CameraPreset = 'portrait' | 'closeup' | 'bust';

export type LightingPreset = 'warm_studio' | 'golden_hour' | 'midnight_loft';

export type WorkspaceTab = 'stage' | 'persona' | 'memory' | 'training' | 'privacy';

export interface AvatarAppearance {
  skinTone: string;
  hairColor: string;
  eyeColor: string;
  lipTint: string;
  outfitColor: string;
}

export interface PersonaProfile {
  name: string;
  userName: string;
  personality: string;
  speechStyle: string;
  backstory: string;
  language: LanguageMode;
  voiceName: VoiceName;
  voiceStyle: string;
  appearance: AvatarAppearance;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  emotion?: Emotion;
  timestamp: number;
  recalledCount?: number;
}

export type MemoryCategory = 'Preference' | 'Fact' | 'Goal' | 'Relationship' | 'Event';

export interface MemoryFact {
  id: string;
  content: string;
  category: MemoryCategory;
  importance: number; // 1-5
  createdAt: number;
  source: 'extracted' | 'manual';
}

export interface SessionSummary {
  id: string;
  title: string;
  summary: string;
  createdAt: number;
  turnCount: number;
}

export interface TrainingExample {
  id: string;
  userPrompt: string;
  assistantReply: string;
  emotion: Emotion;
  qualityScore: number; // 1-5
  activeInPrompt: boolean;
  source: 'chat' | 'imported';
  createdAt: number;
}

export interface ModelConfig {
  provider: 'gemini' | 'ollama';
  ollamaUrl: string;
  ollamaModel: string;
  autoSpeak: boolean;
  autoExtractMemory: boolean;
}

export interface WellbeingConfig {
  sessionReminderMinutes: number; // 0 = off
  encourageRealWorld: boolean;
  transparencyGuardrail: boolean;
}

export interface CompanionBackup {
  version: string;
  exportedAt: number;
  persona: PersonaProfile;
  messages: ChatMessage[];
  memories: MemoryFact[];
  summaries: SessionSummary[];
  trainingExamples: TrainingExample[];
  modelConfig: ModelConfig;
  wellbeing: WellbeingConfig;
}
