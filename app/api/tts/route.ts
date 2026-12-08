import { NextRequest, NextResponse } from 'next/server';
import { ttsAi, getGeminiErrorMessage } from '@/lib/gemini';
import { Emotion, VoiceName } from '@/lib/types';

const ALLOWED_VOICES = new Set<VoiceName>(['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir']);

const EMOTION_STYLE_MAP: Record<Emotion, string> = {
  neutral: 'calm, clear, natural conversational voice',
  happy: 'bright, joyful, smiling conversational voice',
  warm: 'warm, affectionate, gentle and comforting voice',
  curious: 'engaged, intrigued, slightly upbeat inquisitive voice',
  thoughtful: 'reflective, measured, softly paced thoughtful voice',
  surprised: 'lively, genuinely delighted and surprised voice',
  empathetic: 'soft, deeply caring, reassuring and tender voice',
  playful: 'teasing, lighthearted, amused conversational voice',
};

export async function POST(req: NextRequest) {
  try {
    const { text, voiceName, voiceStyle, emotion } = (await req.json()) as {
      text?: string;
      voiceName?: VoiceName;
      voiceStyle?: string;
      emotion?: Emotion;
    };

    const cleanText = (text ?? '').trim().slice(0, 1200);
    if (!cleanText) {
      return NextResponse.json({ error: 'Text is required for speech synthesis.' }, { status: 400 });
    }

    const safeVoice: VoiceName =
      voiceName && ALLOWED_VOICES.has(voiceName) ? voiceName : 'Kore';
    const emotionCue = emotion && EMOTION_STYLE_MAP[emotion] ? EMOTION_STYLE_MAP[emotion] : EMOTION_STYLE_MAP.warm;
    const combinedStyle = voiceStyle ? `${voiceStyle}; ${emotionCue}` : emotionCue;

    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanText,
              speechMetadata: {
                style: combinedStyle,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: safeVoice },
          },
        },
      },
    });

    const base64Audio =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      return NextResponse.json(
        { error: 'TTS model returned no audio data.' },
        { status: 502 }
      );
    }

    return NextResponse.json({
      audioBase64: base64Audio,
      mimeType: 'audio/wav',
    });
  } catch (err) {
    const { status, message } = getGeminiErrorMessage(err);
    return NextResponse.json({ error: message }, { status });
  }
}
