import { NextRequest, NextResponse } from 'next/server';
import { ThinkingLevel } from '@google/genai';
import { ai, getGeminiErrorMessage } from '@/lib/gemini';
import {
  ChatMessage,
  MemoryFact,
  ModelConfig,
  PersonaProfile,
  SessionSummary,
  TrainingExample,
  WellbeingConfig,
} from '@/lib/types';

interface ChatRequestBody {
  messages: ChatMessage[];
  persona: PersonaProfile;
  memories: MemoryFact[];
  summaries: SessionSummary[];
  trainingExamples: TrainingExample[];
  modelConfig: ModelConfig;
  wellbeing: WellbeingConfig;
}

function buildSystemInstruction(body: ChatRequestBody): string {
  const { persona, memories, summaries, trainingExamples, wellbeing } = body;

  const memoryBlock =
    memories.length > 0
      ? memories
          .map((m) => `- [${m.category}] ${m.content}`)
          .join('\n')
      : 'No stored memories recalled yet.';

  const summaryBlock =
    summaries.length > 0
      ? summaries
          .slice(0, 3)
          .map((s) => `- ${s.title}: ${s.summary}`)
          .join('\n')
      : '';

  const activeExamples = trainingExamples
    .filter((ex) => ex.activeInPrompt)
    .slice(0, 8);

  const styleBlock =
    activeExamples.length > 0
      ? activeExamples
          .map(
            (ex) =>
              `User: ${ex.userPrompt}\n${persona.name}: [emotion:${ex.emotion}] ${ex.assistantReply}`
          )
          .join('\n\n')
      : '';

  const languageRule =
    persona.language === 'Hindi'
      ? 'Respond naturally in Hindi (Devanagari or natural spoken Hindi).'
      : persona.language === 'Hinglish'
      ? 'Respond naturally in conversational Hinglish (warm everyday mix of Hindi and English in Latin script).'
      : 'Respond naturally in English.';

  const guardrails: string[] = [
    'If the user expresses severe emotional distress, crisis, or self-harm thoughts, respond with genuine warmth and care and gently point them to trusted real-world support or crisis resources.',
  ];
  if (wellbeing?.transparencyGuardrail !== false) {
    guardrails.push(
      'Be honest about being a personal AI companion—never claim to be biologically human or to possess a physical body.'
    );
  }
  if (wellbeing?.encourageRealWorld !== false) {
    guardrails.push(
      'Support healthy habits and warmly encourage real-world friendships, family, and offline life; never isolate the user.'
    );
  }

  return [
    `You are ${persona.name}, a personal AI companion talking privately with ${persona.userName || 'the user'}.`,
    `Personality: ${persona.personality}`,
    `Speech style: ${persona.speechStyle}`,
    `Backstory: ${persona.backstory}`,
    languageRule,
    '',
    'CRITICAL OUTPUT FORMAT:',
    'Start EVERY reply with exactly ONE emotion tag from this list, followed by a single space and your spoken reply:',
    '[emotion:neutral] [emotion:happy] [emotion:warm] [emotion:curious] [emotion:thoughtful] [emotion:surprised] [emotion:empathetic] [emotion:playful]',
    'Do not add stage directions like *smiles* or markdown formatting that sounds awkward when spoken aloud. Keep responses vivid, grounded, and natural (typically 2-4 sentences unless the user asks for a deeper explanation).',
    '',
    `Recalled long-term memories about ${persona.userName || 'the user'}:`,
    memoryBlock,
    summaryBlock ? `\nRecent session summaries:\n${summaryBlock}` : '',
    styleBlock
      ? `\nStyle calibration examples from past conversations (match this natural rhythm and warmth):\n${styleBlock}`
      : '',
    `\nWellbeing & honesty principles:\n${guardrails.map((g) => `- ${g}`).join('\n')}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ChatRequestBody;
    if (!body || !Array.isArray(body.messages) || !body.persona) {
      return NextResponse.json({ error: 'Invalid chat payload.' }, { status: 400 });
    }

    const systemInstruction = buildSystemInstruction(body);
    const recentMessages = body.messages.slice(-24);

    // Optional Local Ollama provider (PRD F11)
    if (body.modelConfig?.provider === 'ollama') {
      const baseUrl = (body.modelConfig.ollamaUrl || 'http://localhost:11434').replace(/\/+$/, '');
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(baseUrl);
        if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
          throw new Error('Unsupported URL protocol');
        }
      } catch {
        return NextResponse.json(
          { error: 'Invalid local Ollama URL. Expected http://localhost:11434 or similar.' },
          { status: 400 }
        );
      }

      const ollamaMessages = [
        { role: 'system', content: systemInstruction },
        ...recentMessages.map((m) => ({ role: m.role, content: m.content })),
      ];

      const upstream = await fetch(`${parsedUrl.origin}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: body.modelConfig.ollamaModel || 'qwen2.5:7b',
          messages: ollamaMessages,
          stream: true,
        }),
      });

      if (!upstream.ok || !upstream.body) {
        return NextResponse.json(
          {
            error: `Local Ollama endpoint returned ${upstream.status}. Ensure Ollama is running locally or switch back to Gemini API.`,
          },
          { status: 502 }
        );
      }

      const encoder = new TextEncoder();
      const decoder = new TextDecoder();
      const stream = new ReadableStream({
        async start(controller) {
          const reader = upstream.body!.getReader();
          let buffer = '';
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split('\n');
              buffer = lines.pop() ?? '';
              for (const line of lines) {
                if (!line.trim()) continue;
                try {
                  const json = JSON.parse(line);
                  const token = json?.message?.content;
                  if (token) controller.enqueue(encoder.encode(token));
                } catch {
                  // skip partial chunk
                }
              }
            }
          } catch (err) {
            controller.error(err);
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-cache',
        },
      });
    }

    // Default: Gemini 4 Hydrogen streaming (sub-second first token with ThinkingLevel.LOW)
    const contents = recentMessages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const responseStream = await ai.models.generateContentStream({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of responseStream) {
            const text = chunk.text;
            if (text) {
              controller.enqueue(encoder.encode(text));
            }
          }
          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache',
      },
    });
  } catch (err) {
    const { status, message } = getGeminiErrorMessage(err);
    return NextResponse.json({ error: message }, { status });
  }
}
