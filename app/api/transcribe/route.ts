import { NextRequest, NextResponse } from 'next/server';
import { ai, getGeminiErrorMessage } from '@/lib/gemini';

export async function POST(req: NextRequest) {
  try {
    const { audioBase64, mimeType, language } = (await req.json()) as {
      audioBase64?: string;
      mimeType?: string;
      language?: string;
    };

    if (!audioBase64) {
      return NextResponse.json({ error: 'No audio payload provided.' }, { status: 400 });
    }

    const safeMime = mimeType || 'audio/webm';
    const promptText =
      language === 'Hindi'
        ? 'Transcribe this spoken audio accurately in Hindi. Output only the spoken words.'
        : language === 'Hinglish'
        ? 'Transcribe this spoken audio accurately in Hinglish (Hindi/English in Latin script). Output only the spoken words.'
        : 'Transcribe this spoken audio accurately. Output only the spoken words without timestamps or labels.';

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: safeMime,
              data: audioBase64,
            },
          },
          { text: promptText },
        ],
      },
    });

    const transcript = (response.text ?? '').trim();
    return NextResponse.json({ transcript });
  } catch (err) {
    const { status, message } = getGeminiErrorMessage(err);
    return NextResponse.json({ error: message }, { status });
  }
}
