# Aurelia — Personal 3D AI Companion Studio

**Aurelia** is a private, browser-first 3D AI companion studio built with **Next.js**, **Three.js**, **VRM**, and the **Gemini API**. It combines an expressive real-time 3D character, natural voice conversation with audio-driven lip-sync, inspectable browser-local long-term memory, and a complete past-conversation dataset & LoRA fine-tuning workflow.

---

## Why Aurelia Exists (Problem Statement)

Most AI companion tools force an uncomfortable trade-off:
- **Commercial companion apps** lock intimate conversations on third-party clouds, obscure memory, and prevent users from owning or fine-tuning their data.
- **Standard chat interfaces** are text-only and stateless, forgetting personal context across sessions and lacking human visual presence.
- **Game-engine 3D avatars** require heavy GPUs and complex setup before you can even have a single conversation.

**Aurelia solves this** by delivering a real-time 3D portrait studio directly in the browser—keeping your chat history, memories, persona, and training data **100% locally owned**, while decoupling memory and identity from the underlying AI model.

---

## Key Features

- **Real-Time 3D Portrait & Custom `.vrm` Support**  
  Starts immediately with a procedurally sculpted, PBR studio-lit 3D character featuring natural eye contact, periodic blinking, breathing, and 8 emotion-driven facial rigs (`neutral`, `happy`, `warm`, `curious`, `thoughtful`, `surprised`, `empathetic`, `playful`). Drag and drop any `.vrm` model (0.x or 1.0) onto the stage to swap avatars live.
- **Natural Voice Input & Output with 60fps Lip-Sync**  
  Speak via microphone (`gemini-3.5-transcribe`), hear emotion-directed neural speech (`gemini-3.8-flash-lite-tts`), watch real-time Web Audio FFT spectral lip-sync (`aa`, `oh`, `ee`), and interrupt mid-response at any moment.
- **Editable Persona, Appearance & Model Switcher**  
  Customize name, personality, speech style, backstory, language (`English`, `Hindi`, `Hinglish`), voice tone, and live 3D skin/hair/eye/lip/knitwear colors. Switch cleanly between **Gemini 4 Hydrogen** and a **Local Ollama** endpoint (including your own fine-tuned LoRA model).
- **Transparent Long-Term Memory**  
  Automatically extracts durable user facts (`Preference`, `Fact`, `Goal`, `Relationship`, `Event`) and session summaries, retrieves relevant memories every turn, and lets you search, add, edit, or delete any stored memory.
- **Past-Conversation Training & LoRA Fine-Tuning Studio**  
  Import past chats from `.json`, `.jsonl`, or plain text / WhatsApp logs, clean and scrub PII with Gemini, activate top pairs for immediate in-context style adaptation, and export `aurelia_dataset.jsonl` + an Unsloth QLoRA `train_lora.py` script.
- **Privacy & Wellbeing Guardrails**  
  Local browser storage by default, full JSON backup/restore, one-click permanent erasure, AI honesty guardrails, supportive crisis-care handling, and optional session break reminders.

---

## Tech Stack

- **Framework**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Motion
- **3D & Avatar Engine**: Three.js (`MeshPhysicalMaterial`, `RoomEnvironment`, `OrbitControls`) + `@pixiv/three-vrm`
- **Audio & Lip-Sync**: Web Audio API (`AnalyserNode` spectral visemes) + `MediaRecorder`
- **AI Models (Server-Side via `@google/genai`)**:
  - `gemini-4-hydrogen` — low-latency streaming chat, memory extraction, and dataset cleaning
  - `gemini-3.8-flash-lite-tts` (`v1beta`) — expressive voice synthesis
  - `gemini-3.5-transcribe` — speech-to-text transcription
  - Optional local **Ollama** proxy (`Qwen`, `Llama`, `Mistral`, or custom fine-tuned GGUF)

---

## Getting Started

### 1. Environment Variables
Copy `.env.example` to `.env.local` and configure your server-side Gemini API key:

```env
GEMINI_API_KEY="your_gemini_api_key"
APP_URL="http://localhost:3000"
```

> **Security Note:** `GEMINI_API_KEY` is accessed strictly inside server-side API routes (`app/api/*`) and is never exposed to browser code.

### 2. Install & Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to launch Aurelia.

### 3. Build for Production

```bash
npm run build
npm run start
```

---

## Documentation

For full Product Management analysis, competitive comparison, system architecture, and LoRA training workflows, see the `/doc` folder:

- [`doc/PRODUCT_DOCUMENTATION.md`](doc/PRODUCT_DOCUMENTATION.md) — Problem statement, competitive landscape ("what already exists"), full feature specification, value proposition, KPIs, and roadmap.
- [`doc/ARCHITECTURE_AND_TRAINING_GUIDE.md`](doc/ARCHITECTURE_AND_TRAINING_GUIDE.md) — Module map, API contracts, 3D lip-sync internals, and step-by-step Unsloth LoRA fine-tuning + Ollama loading guide.

---

## Privacy & Responsible Use

Aurelia is designed as a private, non-commercial personal project. It never clones a real person's likeness or voice, stores conversation data locally on your device, and includes configurable wellbeing reminders and honesty guardrails.
