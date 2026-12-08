# Aurelia — Technical Architecture & LoRA Training Playbook

This guide documents the engineering internals of Aurelia: the API contracts, real-time 3D expression & lip-sync pipeline, local memory retrieval algorithm, and step-by-step instructions for fine-tuning a personal LoRA adapter on your own conversation history.

---

## 1. Directory & Module Map

```
/
├── app/
│   ├── layout.tsx                   # Root layout, fonts (Cormorant Garamond, Plus Jakarta Sans, JetBrains Mono)
│   ├── globals.css                  # Tailwind v4 theme variables and studio scrollbars
│   ├── page.tsx                     # Home entry mounting CompanionStudio
│   └── api/
│       ├── chat/route.ts            # Streaming chat (Gemini 4 Hydrogen or Local Ollama proxy)
│       ├── tts/route.ts             # Neural speech synthesis (Gemini 3.8 Flash Lite TTS on v1beta)
│       ├── transcribe/route.ts      # Speech-to-text microphone transcription (Gemini 3.5 Transcribe)
│       ├── memory/route.ts          # Structured fact extraction & session summarization
│       └── dataset/clean/route.ts   # Past-chat cleaning, PII scrubbing, emotion tagging & quality scoring
├── components/
│   ├── CompanionStudio.tsx          # Root client state orchestrator, streaming, voice & memory sync
│   ├── ChatPanel.tsx                # Conversation stream, voice controls, interruption & dataset bookmarking
│   ├── PersonaPanel.tsx             # Identity editor, voice preview, live 3D appearance & Ollama switcher
│   ├── MemoryPanel.tsx              # Memory search, category filter, inline CRUD & session summaries
│   ├── TrainingPanel.tsx            # Past-chat importer, AI cleaner, live style toggles & LoRA exporter
│   ├── PrivacyPanel.tsx             # Wellbeing guardrails, JSON backup/restore & one-click wipe
│   └── avatar/
│       ├── AvatarViewport.tsx       # Three.js WebGL scene, RoomEnvironment, 3-point lighting, VRM loader
│       ├── sculptedAvatar.ts        # Sculpted procedural PBR 3D portrait bust & facial expression rig
│       └── proceduralTextures.ts    # Procedural CanvasTexture generators (skin, roughness, iris, hair, knit)
├── lib/
│   ├── gemini.ts                    # Shared server-side @google/genai clients (standard + v1beta TTS)
│   ├── audioEngine.ts               # Web Audio API playback + 60fps FFT spectral lip-sync analyzer
│   ├── storage.ts                   # LocalStorage persistence, memory retrieval, parsers & LoRA script builder
│   └── types.ts                     # Shared TypeScript domain interfaces
└── doc/
    ├── PRODUCT_DOCUMENTATION.md     # Full PM strategy, problem statement, market analysis & PRD alignment
    └── ARCHITECTURE_AND_TRAINING_GUIDE.md
```

---

## 2. Server-Side API Contracts

All Gemini SDK calls execute exclusively on the server using `process.env.GEMINI_API_KEY`.

### `POST /api/chat`
- **Model**: `gemini-4-hydrogen` (`ThinkingLevel.LOW`) or optional user-configured local Ollama endpoint (`/api/chat`).
- **Behavior**: Injects persona profile, language preference (`English`, `Hindi`, `Hinglish`), top recalled memories, recent session summaries, active style-calibration pairs, and wellbeing guardrails into the system instruction. Streams raw UTF-8 text chunks beginning with an emotion directive `[emotion:<tag>]`.

### `POST /api/tts`
- **Model**: `gemini-3.8-flash-lite-tts` via `v1beta` (`ttsAi`).
- **Behavior**: Combines the companion's `voiceStyle` with the current detected `emotion` into `speechMetadata.style` and selects one of the prebuilt voices (`Kore`, `Zephyr`, `Puck`, `Charon`, `Fenrir`). Returns base64-encoded 24kHz mono WAV audio.

### `POST /api/transcribe`
- **Model**: `gemini-3.5-transcribe`.
- **Behavior**: Accepts base64 `MediaRecorder` audio (`audio/webm` or `audio/mp4`) and language hint, returning clean spoken text.

### `POST /api/memory`
- **Model**: `gemini-4-hydrogen` with strict JSON `responseSchema`.
- **Behavior**: Compares the latest conversation turns against existing memories to extract only non-duplicate durable facts (`Preference`, `Fact`, `Goal`, `Relationship`, `Event`, importance 1–5) and an optional episodic session summary.

### `POST /api/dataset/clean`
- **Model**: `gemini-4-hydrogen` with strict JSON `responseSchema`.
- **Behavior**: Filters low-signal filler turns, optionally redacts emails/phones/addresses with `[REDACTED]`, labels each pair with one of the 8 avatar emotions, and scores persona fidelity (1–5).

---

## 3. Real-Time 3D Expression & Lip-Sync Pipeline

1. **Emotion Tag Streaming**: As tokens arrive from `/api/chat`, `parseEmotionPrefix()` strips `[emotion:warm]` before rendering text in the UI and immediately updates the 3D rig target pose.
2. **Damped Kinematics**: `sculptedAvatar.ts` smoothly interpolates eyebrow height/tilt, upper/lower eyelid squint, head nod/tilt, and smile curvature using `THREE.MathUtils.damp()` with zero per-frame garbage collection.
3. **Spectral Viseme Analysis**: `CompanionAudioEngine` routes decoded WAV playback through a 256-point Web Audio `AnalyserNode`. Every animation frame extracts:
   - **Low-mid formant energy** → `open` (`aa` jaw drop)
   - **Low resonant energy** → `round` (`oh` / `ou` lip rounding)
   - **Upper formant energy** → `wide` (`ee` / `ih` horizontal stretch)
4. **Custom `.vrm` Support**: Dropping any `.vrm` file onto the Stage loads it via `GLTFLoader` + `VRMLoaderPlugin`, maps emotion & viseme channels to `vrm.expressionManager`, and animates humanoid `head` and `chest` bones automatically.
5. **Software WebGL Resilience**: Automatically detects software WebGL renderers (SwiftShader/llvmpipe) to cap pixel ratio, disable heavy shadow passes, and pace animation frames cleanly via WebGL2 fence sync (`afterDraw`) so the UI never freezes.

---

## 4. Training Your Personal LoRA Adapter (End-to-End)

Aurelia supports **two levels** of learning from past conversations:

### Level 1: Instant Live Style Adaptation (Zero GPU Required)
1. Open the **Training** tab.
2. Paste or upload past conversation transcripts (`.json`, `.jsonl`, or WhatsApp/plain `Name: message` logs), or click **Import Current Chat**.
3. Click **Clean & Score Dataset** (enable PII redaction if desired).
4. Check up to **8 highest-quality pairs** — they immediately calibrate the companion's live phrasing on the very next turn.

### Level 2: Local 4-bit QLoRA Fine-Tuning & Ollama Deployment (8 GB+ GPU)
1. In the **Training** tab, click **Export aurelia_dataset.jsonl** and **Download Unsloth train_lora.py**.
2. Place both files in the same folder on your GPU machine (or Google Colab / private cloud GPU).
3. Install dependencies and run training:
   ```bash
   pip install "unsloth[colab-new] @ git+https://github.com/unslothai/unsloth.git"
   pip install trl datasets accelerate bitsandbytes
   python train_lora.py
   ```
4. The script trains a 4-bit QLoRA adapter on `Qwen2.5-7B-Instruct` and exports a quantized `q4_k_m` GGUF file.
5. Register the GGUF model in Ollama:
   ```bash
   ollama create aria-lora -f Modelfile
   ollama serve
   ```
6. Open Aurelia's **Persona** tab, switch **Language Model Backend** to **Local Ollama**, enter `http://localhost:11434` and model name `aria-lora`, and chat privately with your own fine-tuned companion while keeping all existing memories and 3D expressions intact.
