import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import { ai, getGeminiErrorMessage } from '@/lib/gemini';
import { ChatMessage, MemoryFact } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const { messages, existingMemories, personaName, userName, includeSummary } =
      (await req.json()) as {
        messages: ChatMessage[];
        existingMemories: MemoryFact[];
        personaName: string;
        userName: string;
        includeSummary?: boolean;
      };

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ facts: [], summary: null });
    }

    const transcript = messages
      .slice(-16)
      .map((m) => `${m.role === 'user' ? userName || 'User' : personaName || 'Companion'}: ${m.content}`)
      .join('\n');

    const knownList = existingMemories
      .slice(0, 40)
      .map((m) => `- ${m.content}`)
      .join('\n');

    const prompt = [
      `Analyze the conversation between ${userName || 'the user'} and ${personaName || 'their companion'}.`,
      'Extract ONLY durable, genuinely useful new personal facts about the user (preferences, routines, goals, relationships, key life events, tastes, projects).',
      'Skip trivial small talk and DO NOT repeat anything already covered in the existing memory list.',
      includeSummary
        ? 'Also write a concise 2-sentence session summary with a short 3-6 word title.'
        : 'Leave sessionTitle and sessionSummary empty strings unless there are at least 6 turns.',
      '',
      'Existing memories:',
      knownList || '(none yet)',
      '',
      'Recent conversation:',
      transcript,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            newFacts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  content: {
                    type: Type.STRING,
                    description: 'Concise third-person fact about the user.',
                  },
                  category: {
                    type: Type.STRING,
                    description: 'One of: Preference, Fact, Goal, Relationship, Event',
                  },
                  importance: {
                    type: Type.INTEGER,
                    description: 'Importance from 1 (minor) to 5 (core personal detail).',
                  },
                },
                required: ['content', 'category', 'importance'],
              },
            },
            sessionTitle: {
              type: Type.STRING,
              description: 'Short 3-6 word title for this conversation session.',
            },
            sessionSummary: {
              type: Type.STRING,
              description: 'Concise 1-2 sentence summary of key topics and mood.',
            },
          },
          required: ['newFacts', 'sessionTitle', 'sessionSummary'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      newFacts?: Array<{ content: string; category: string; importance: number }>;
      sessionTitle?: string;
      sessionSummary?: string;
    };

    const validCategories = new Set(['Preference', 'Fact', 'Goal', 'Relationship', 'Event']);
    const facts = (parsed.newFacts ?? [])
      .filter((f) => f.content && f.content.trim().length > 4)
      .map((f) => ({
        content: f.content.trim(),
        category: validCategories.has(f.category) ? f.category : 'Fact',
        importance: Math.min(5, Math.max(1, Math.round(Number(f.importance) || 3))),
      }));

    const summary =
      parsed.sessionSummary && parsed.sessionSummary.trim().length > 10
        ? {
            title: parsed.sessionTitle?.trim() || 'Conversation Snapshot',
            summary: parsed.sessionSummary.trim(),
          }
        : null;

    return NextResponse.json({ facts, summary });
  } catch (err) {
    const { status, message } = getGeminiErrorMessage(err);
    return NextResponse.json({ error: message }, { status });
  }
}
