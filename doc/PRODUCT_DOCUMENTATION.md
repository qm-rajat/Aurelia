# Aurelia — Product Management Documentation

**Document Type:** Product Strategy, Market Analysis & Functional Specification  
**Product:** Aurelia (Personal 3D AI Companion Studio)  
**Version:** 1.0  
**Status:** Shipped Prototype (Phases P1–P4 Implemented in Web Studio)  
**Author:** Product Management  

---

## 1. Executive Summary

**Aurelia** is a private, single-user 3D AI companion studio built to unite four capabilities that rarely coexist cleanly in a single product: **an expressive real-time 3D portrait avatar**, **natural low-latency voice conversation with audio-driven lip-sync**, **transparent local long-term memory**, and **personal conversation training for style adaptation and LoRA fine-tuning**.

Unlike commercial companion platforms that monetize user vulnerability, lock personal history inside opaque cloud servers, or trap users inside a single vendor's model, Aurelia puts the individual builder in complete control. Conversations, extracted personal memories, persona definitions, and training datasets stay stored locally in the user's browser with full JSON portability and one-click permanent deletion.

---

## 2. Problem Statement

People who want a deeply personalized, expressive AI companion face five persistent structural problems today:

1. **Disembodied, Static Interactions**  
   Standard AI chat interfaces are walls of text. Even when voice is bolted on, there is no real-time visual presence—no eye contact, micro-expressions, emotional shifts, or synchronized lip movement that make a conversation feel alive and responsive.

2. **Amnesia & Persona Drift**  
   General-purpose chatbots forget personal preferences, ongoing projects, and emotional context once a thread ends or hits context limits. Users constantly repeat themselves, breaking continuity and natural rapport.

3. **Loss of Privacy & Data Ownership**  
   Commercial AI companion apps store intimate conversations on third-party servers, frequently monetize subscriptions or behavioral data, restrict full data export, and can alter or shut down personas overnight without user consent.

4. **No Practical Way to Learn from Past Conversations**  
   Users often have rich existing chat histories or favorite conversational rhythms they want their companion to learn from. Turning raw chat logs into clean, PII-scrubbed, emotion-labeled training data—and actually feeding that style back into both live prompts and local LoRA fine-tuning—normally requires stitching together fragile Python scripts and manual formatting.

5. **Model & Avatar Vendor Lock-In**  
   Switching between fast cloud APIs and private local open-weights models (like Qwen, Llama, or Mistral via Ollama), or upgrading from a built-in 3D character to a custom `.vrm` avatar, typically forces rebuilding the entire application from scratch.

### Core Problem Summary
> *How might we give a single user a private, emotionally expressive 3D AI companion with real-time voice lip-sync, inspectable long-term memory, and an end-to-end personal conversation training workflow—without sacrificing privacy, model portability, or healthy human boundaries?*

---

## 3. Competitive Landscape — What Already Exists

To position Aurelia clearly, we evaluated four existing categories of tools and mapped where each category falls short:

| Category | Representative Examples | What They Do Well | Critical Gaps & Limitations |
| :--- | :--- | :--- | :--- |
| **Commercial Companion Apps** | Replika, Character.AI, Kindroid, Nomi | Accessible onboarding, prebuilt personas, hosted mobile UX, basic voice modes | Cloud-locked personal data; subscription paywalls; opaque memory systems; sudden persona/policy shifts; zero LoRA export or local model option; often stylized static avatars without VRM import |
| **General AI Assistants** | ChatGPT Voice, Claude, Gemini App | High intelligence, strong reasoning, polished voice quality | Designed as utilitarian assistants rather than customizable 3D companions; no interactive 3D facial expression engine; no VRM support; no personal LoRA dataset curation pipeline |
| **Open-Source Roleplay Frontends** | SillyTavern, Open WebUI, Oobabooga | Deep prompt control, local LLM support (Ollama/llama.cpp), strong community plugins | High setup friction; fragmented plugin ecosystem; 2D sprite cards by default rather than integrated PBR 3D portrait + real-time FFT lip-sync; steep UX curve for non-DevOps workflows |
| **Game-Engine Digital Humans** | Unreal MetaHuman + Audio2Face + Pixel Streaming | Cinema-grade photorealism, film-quality skeletal rigs | Requires $1,500+ GPU (12–16 GB VRAM minimum), complex Unreal Engine & streaming server ops, high cloud GPU hourly costs, no built-in memory or conversation training UI |

### The Strategic Whitespace Aurelia Captures
Aurelia sits in the underserved sweet spot between **consumer simplicity** and **builder sovereignty**:
- Runs immediately in any modern web browser (no heavy Unreal install required to start).
- Ships with a custom studio-lit 3D portrait avatar out of the box **and** natively loads user-supplied `.vrm` models.
- Decouples the **Memory + Persona + Training Layer** from the **Model Provider**, letting users start instantly with Gemini API and seamlessly switch to a locally fine-tuned Ollama LoRA model whenever ready.

---

## 4. What We Have Created

**Aurelia** is a full-stack Next.js (App Router) + Three.js + Gemini API web studio organized into five cohesive workspaces, all sharing a single persistent local state engine and an uninterrupted WebGL 3D stage.

### 4.1 Stage Workspace — Interactive 3D Avatar & Real-Time Conversation
- **Custom Sculpted PBR 3D Portrait Bust (`components/avatar/sculptedAvatar.ts`)**:  
  Procedurally sculpted high-resolution facial geometry (refined jawline, cheekbones, orbital recesses, sculpted nose, Cupid's-bow articulated lips, inner oral cavity, upper teeth, layered Catmull-Rom flowing hair strands, cashmere mock-neck knitwear, and brushed-gold jewelry) textured with procedural `CanvasTexture` skin albedo (blush & micro-grain), T-zone specular roughness, fibrous radial iris + catchlights, anisotropic hair sheen, and knit fabric.
- **Native `.vrm` Avatar Loader (`@pixiv/three-vrm`)**:  
  Drag-and-drop or upload any `.vrm` (0.x or 1.0) model directly onto the Stage. Aurelia auto-frames the camera on the VRM head bone and maps live emotions, blinking, breathing, and lip-sync visemes to the VRM `expressionManager`.
- **8 Real-Time LLM-Driven Emotions**:  
  Every companion response streams with an inline structured emotion directive (`neutral`, `happy`, `warm`, `curious`, `thoughtful`, `surprised`, `empathetic`, `playful`) that smoothly interpolates eyebrow arcs, eye squint (Duchenne smile), head tilt, and mouth shape via frame-rate-independent exponential damping (`THREE.MathUtils.damp`).
- **Audio-Driven 60fps Lip-Sync (`lib/audioEngine.ts`)**:  
  Web Audio API `AnalyserNode` computes real-time low/mid/high speech formant energies to drive jaw opening (`aa`), lip rounding (`oh`), and lip widening (`ee`) synchronized directly with synthesized speech playback.
- **Studio Camera & Lighting Controls**:  
  Collapsible bottom studio dock with 3 camera presets (`Portrait`, `Close-up`, `Bust`), 3 lighting moods (`Warm Studio`, `Golden Hour`, `Midnight Loft`), interactive OrbitControls, expression tester, and graceful software-WebGL pacing.
- **Streaming Chat + Voice I/O + Interruption Support**:  
  - Streaming responses via `POST /api/chat` (`gemini-4-hydrogen` with `ThinkingLevel.LOW` for sub-second first tokens).
  - Voice input via browser `MediaRecorder` -> `POST /api/transcribe` (`gemini-3.5-transcribe`).
  - Emotion-styled neural voice output via `POST /api/tts` (`gemini-3.8-flash-lite-tts` on `v1beta`).
  - Instant **Interrupt** button (and automatic interruption when recording starts) that aborts in-flight streaming requests and cuts audio playback immediately.

### 4.2 Persona & Model Workspace (`components/PersonaPanel.tsx`)
- Full identity editor: companion name, user name, personality temperament, speech style, backstory, and conversational language (`English`, `Hindi`, `Hinglish`).
- Voice persona picker (`Kore`, `Zephyr`, `Puck`, `Charon`, `Fenrir`) with custom vocal direction and a live **Preview Voice** button that animates the 3D avatar beside the editor.
- Live 3D appearance palette customizer (skin tone, hair shade, eye iris color, lip tint, knitwear shade) updating PBR textures in real time.
- **Model Provider Switcher**: Switch cleanly between **Gemini 4 Hydrogen (Cloud API)** and any **Local Ollama Endpoint** (`http://localhost:11434` + custom model or fine-tuned GGUF adapter name).

### 4.3 Long-Term Memory Workspace (`components/MemoryPanel.tsx`)
- **Automatic Fact Extraction & Summarization (`POST /api/memory`)**:  
  Uses structured JSON schema output to extract durable user facts categorized across `Preference`, `Fact`, `Goal`, `Relationship`, and `Event` (priority 1–5) plus episodic session summaries, automatically running in the background every 3 user turns or on demand.
- **Turn-by-Turn Relevance Retrieval (`lib/storage.ts`)**:  
  Scores all stored memories on every message using token/prefix overlap, importance weighting, and recency decay, injecting the top recalled memories transparently into the prompt and displaying how many memories informed each reply.
- **Full Transparency & CRUD Viewer**:  
  Search, filter by category, manually add memories, edit any extracted fact inline, or delete individual facts and session summaries.

### 4.4 Past-Conversation Training & LoRA Studio (`components/TrainingPanel.tsx`)
- **Multi-Format Ingestion**:  
  Import past conversations via paste or file upload (`.json`, ChatML `.jsonl`, or plain text / WhatsApp-style dialogue logs), or harvest turns directly from the live Aurelia chat (`Save to dataset` on individual turns or `Import Current Chat`).
- **AI Dataset Cleaner & PII Scrubber (`POST /api/dataset/clean`)**:  
  Filters low-effort filler turns, redacts personal emails/phones/addresses when enabled, tags each pair with the matching facial emotion, and assigns a 1–5 persona alignment score.
- **Immediate Live Style Adaptation**:  
  Checked training pairs are injected immediately as in-context few-shot style examples so the companion matches the user's preferred phrasing and cadence right away—before even touching a GPU.
- **Ready-to-Run LoRA Fine-Tuning Export**:  
  One-click download of `aurelia_dataset.jsonl` (standard ChatML format) and `train_lora.py` (Unsloth 4-bit QLoRA training script for Qwen 2.5 7B with automatic GGUF export for local Ollama loading).

### 4.5 Privacy, Data Ownership & Wellbeing Workspace (`components/PrivacyPanel.tsx`)
- Live inventory of local data (messages, memories, summaries, training pairs).
- Configurable wellbeing guardrails: AI honesty principle (never claims to be biologically human or physical), healthy real-world connection encouragement, crisis care guidance in the system prompt, and optional session break reminders (`Off`, `30m`, `45m`, `60m`).
- Full JSON backup export (`aurelia-backup-YYYY-MM-DD.json`), full JSON restore, and **One-Click Permanent Delete** of all local browser storage.

---

## 5. How It Helps — Value Proposition & User Outcomes

| User Need | How Aurelia Helps | Concrete Outcome |
| :--- | :--- | :--- |
| **"I want my companion to feel genuinely present, not like a text box."** | Real-time 3D portrait + VRM support + eye contact + automatic emotion tagging + 60fps FFT lip-sync | Visible facial reaction begins as the first tokens stream; mouth movement tracks every spoken syllable naturally |
| **"I hate re-explaining my life every new session."** | Automatic background fact extraction + local relevance retrieval + editable Memory Viewer | Companion recalls preferences, goals, and past sessions across reloads while letting the user inspect or correct any memory |
| **"I want it to learn from my real past conversations."** | Built-in transcript parser + Gemini dataset cleaner + live style injection + LoRA export | Turns messy chat exports into live conversational calibration in seconds, and into a clean QLoRA dataset in one click |
| **"I don't want my private chats locked on someone else's platform."** | Browser-local persistence + full JSON export/restore + Ollama switcher + one-click erase | Complete data sovereignty and model independence with zero subscription lock-in |
| **"I want to experiment safely and responsibly."** | Built-in honesty, crisis-care, and real-world connection guardrails + break reminders | Supports healthy, grounded personal exploration without deceptive human mimicry |

---

## 6. High-Level System Architecture

```
┌────────────────────────────────────────────────────────────────────────────┐
│                        Browser (Private Local Client)                      │
│                                                                            │
│  ┌──────────────────────────────┐    ┌──────────────────────────────────┐  │
│  │ Three.js + @pixiv/three-vrm  │    │ Local Persistence (localStorage) │  │
│  │ - Sculpted PBR 3D Portrait   │    │ - Persona & 3D Appearance        │  │
│  │ - Drag-and-Drop .VRM Loader  │    │ - Chat History                   │  │
│  │ - 8 Emotion Blendshape Rigs  │    │ - Extracted Facts & Summaries    │  │
│  │ - Eye Gaze, Blink, Breathing │    │ - Curated Training Pairs         │  │
│  └──────────────▲───────────────┘    └────────────────▲─────────────────┘  │
│                 │ 60fps Visemes                       │ Retrieval & CRUD   │
│  ┌──────────────┴───────────────┐    ┌────────────────┴─────────────────┐  │
│  │ Web Audio API Engine         │    │ CompanionStudio Orchestrator     │  │
│  │ - WAV Decoder & Playback     │◄───│ - Streaming Chat & Interrupt     │  │
│  │ - FFT Spectral Lip-Sync      │    │ - MediaRecorder Mic Capture      │  │
│  └──────────────────────────────┘    └────────────────┬─────────────────┘  │
└───────────────────────────────────────────────────────┼────────────────────┘
                                                        │ HTTPS / Fetch
┌───────────────────────────────────────────────────────▼────────────────────┐
│                    Next.js Server-Side API Routes                          │
│                                                                            │
│  POST /api/chat          ──► Gemini 4 Hydrogen (Stream) OR Local Ollama    │
│  POST /api/tts           ──► Gemini 3.8 Flash Lite TTS (v1beta WAV Audio)  │
│  POST /api/transcribe    ──► Gemini 3.5 Transcribe (STT)                   │
│  POST /api/memory        ──► Gemini 4 Hydrogen (Structured JSON Facts)     │
│  POST /api/dataset/clean ──► Gemini 4 Hydrogen (Clean, PII Redact, Score)  │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 7. Safety, Privacy & Wellbeing Principles

Aligned directly with Section 9 & 10 of the Personal AI Companion PRD:

1. **Local-First Storage**: All user history, memories, and training sets live in local browser storage by default. Nothing is stored in a multi-tenant database.
2. **Server-Side Secret Hygiene**: `GEMINI_API_KEY` is read strictly on the server via `process.env.GEMINI_API_KEY` and never exposed to client bundles.
3. **Training Data Consent**: Training datasets are built strictly from conversations explicitly imported or bookmarked by the user, with optional automated PII redaction.
4. **Honesty & Non-Deception**: System instructions enforce transparency that the companion is an AI—never claiming biological humanity or physical presence.
5. **Crisis Care & Offline Balance**: If a user expresses severe distress or self-harm, the companion responds with warmth and points toward real-world human and professional support. Optional session break reminders reinforce balanced usage.
6. **Likeness Ethics**: Built-in avatar is procedurally generated (no real human likeness or cloned voice).

---

## 8. Success Metrics & Evaluation Plan

| Objective | Metric | Target | How to Verify in Aurelia |
| :--- | :--- | :--- | :--- |
| **O1: Persona Consistency** | In-character coherence across 50+ turns | ≥ 95% turns stay in persona & language | Multi-turn test in English, Hindi, and Hinglish on Stage |
| **O2: Long-Term Recall** | Accuracy recalling stored user facts across reloads | ≥ 90% recall on 10-fact test set | Reload browser, inspect recalled count & Memory Viewer |
| **O3: Voice Responsiveness** | Text first-token latency & smooth voice interruption | < 1s first token; instant < 50ms stop on Interrupt | Stream chat with `ThinkingLevel.LOW` and test Interrupt mid-speech |
| **O4: Expressive Avatar** | Expression & lip-sync visual alignment | Zero visible lag; smooth damping across all 8 emotions | Speak via TTS and observe eyebrow/mouth/head kinematics + VRM swap |
| **O5: Data Ownership** | Backup, restore, and wipe completeness | 100% round-trip fidelity & complete local erasure | Run Export JSON -> Delete Everything -> Restore JSON in Privacy tab |
| **O6: Personal Learning** | Preference for style-calibrated / LoRA replies | Style-adapted replies rated higher in blind A/B test | Compare base replies vs 8 active curated pairs or fine-tuned Ollama GGUF |

---

## 9. Risk Register & Phased Roadmap

### Key Risks & Mitigations
- **Hardware / GPU Constraints**: Solved by running browser-native Three.js + Gemini API by default (zero local GPU needed), while keeping Ollama + QLoRA export ready for users with 8 GB+ VRAM.
- **Uncanny Valley Risk**: Mitigated through warm editorial portrait lighting, soft subsurface-style PBR shading, smooth exponential damping on every facial movement, and instant `.vrm` model swapping.
- **Noisy Training Data**: Mitigated via the dedicated AI Cleaner & PII Scrubber before JSONL export.

### Phased Roadmap
- **Phase 1–4 (Completed in Aurelia v1.0)**: Streaming chat, editable persona, local memory extraction/retrieval/viewer, voice STT/TTS with interruption, sculpted 3D portrait + `.vrm` loader with audio-driven lip-sync and 8 emotions, local Ollama switcher, past-conversation import, dataset cleaner, and Unsloth LoRA script export.
- **Phase 5 (Next Evolution)**: Full-duplex WebSocket streaming via Gemini Live API (`gemini-3.8-live`) for sub-500ms conversational barge-in, client-side IndexedDB + embedding vector search (`gemini-embedding-2`) for 10,000+ memories, and optional Unreal Engine MetaHuman Pixel Streaming connector.
