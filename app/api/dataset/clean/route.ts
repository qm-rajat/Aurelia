import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import { ai, getGeminiErrorMessage } from '@/lib/gemini';
import { EMOTIONS, PersonaProfile, TrainingExample } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const { examples, persona, redactPii } = (await req.json()) as {
      examples: TrainingExample[];
      persona: PersonaProfile;
      redactPii?: boolean;
    };

    if (!Array.isArray(examples) || examples.length === 0) {
      return NextResponse.json({ error: 'No conversation pairs provided.' }, { status: 400 });
    }

    const batch = examples.slice(0, 30);
    const formatted = batch
      .map(
        (ex, i) =>
          `[${i}] USER: ${ex.userPrompt}\n[${i}] ASSISTANT: ${ex.assistantReply}`
      )
      .join('\n\n');

    const prompt = [
      `Clean and curate these personal conversation pairs for fine-tuning ${persona.name}'s LoRA adapter.`,
      `Target personality: ${persona.personality}`,
      `Target speech style: ${persona.speechStyle}`,
      redactPii
        ? 'Redact any personal phone numbers, email addresses, street addresses, or passwords with [REDACTED].'
        : 'Preserve natural conversational wording without altering personal nuances.',
      'Remove low-effort filler turns (e.g. "ok", "k") by setting keep=false.',
      `Assign the best matching emotion tag from: ${EMOTIONS.join(', ')}.`,
      'Score persona alignment & conversational quality from 1 to 5.',
      '',
      formatted,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            cleaned: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  index: { type: Type.INTEGER },
                  keep: { type: Type.BOOLEAN },
                  userPrompt: { type: Type.STRING },
                  assistantReply: { type: Type.STRING },
                  emotion: { type: Type.STRING },
                  qualityScore: { type: Type.INTEGER },
                },
                required: [
                  'index',
                  'keep',
                  'userPrompt',
                  'assistantReply',
                  'emotion',
                  'qualityScore',
                ],
              },
            },
          },
          required: ['cleaned'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      cleaned?: Array<{
        index: number;
        keep: boolean;
        userPrompt: string;
        assistantReply: string;
        emotion: string;
        qualityScore: number;
      }>;
    };

    const validEmotions = new Set<string>(EMOTIONS);
    const cleaned = (parsed.cleaned ?? [])
      .filter((item) => item.keep && item.userPrompt?.trim() && item.assistantReply?.trim())
      .map((item) => ({
        index: item.index,
        userPrompt: item.userPrompt.trim(),
        assistantReply: item.assistantReply.trim(),
        emotion: validEmotions.has(item.emotion) ? item.emotion : 'warm',
        qualityScore: Math.min(5, Math.max(1, Math.round(Number(item.qualityScore) || 4))),
      }));

    return NextResponse.json({
      cleaned,
      droppedCount: Math.max(0, batch.length - cleaned.length),
    });
  } catch (err) {
    const { status, message } = getGeminiErrorMessage(err);
    return NextResponse.json({ error: message }, { status });
  }
}
