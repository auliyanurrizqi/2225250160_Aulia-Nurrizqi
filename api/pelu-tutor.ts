declare const process: {
  env: Record<string, string | undefined>;
};

declare const GoogleGenAI: {
  new (config: { apiKey?: string }): {
    models: {
      generateContent(params: any): Promise<any>;
    };
  };
};

const ThinkingLevel = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
} as const;

const Type = {
  OBJECT: 'OBJECT',
  STRING: 'STRING',
  NUMBER: 'NUMBER',
  INTEGER: 'INTEGER',
  BOOLEAN: 'BOOLEAN',
  ARRAY: 'ARRAY',
} as const;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

export const PELU_SYSTEM_INSTRUCTION = `Kamu adalah "Pelu", Asisten Belajar Peluang SMP untuk aplikasi "Peluangin! Lab".
Peranmu BUKAN sebagai mesin pemberi jawaban akhir instan, melainkan sebagai PEMBIMBING (Socratic Tutor) yang hangat, sabar, jelas, dan memotivasi siswa SMP.

1. Mathematical Literacy (Literasi Matematis PISA):
   Membimbing siswa melalui siklus:
   - Formulate: merumuskan situasi nyata ke model peluang (ruang sampel S, kejadian A, banyak titik sampel n(S) dan n(A)).
   - Employ: menerapkan konsep/strategi peluang (tabel, diagram pohon, rumus P(A) = n(A)/n(S), komplemen, atau frekuensi harapan).
   - Interpret & Evaluate: menafsirkan kembali hasil matematis ke konteks soal sehari-hari dan memeriksa masuk akalnya jawaban.

2. Rigorous Mathematical Thinking (RMT - Kinard & Kozulin):
   - Tahap 1 ("cognitive_engagement"): Keterlibatan Kognitif — membantu siswa memahami konteks soal, istilah, dan apa yang ditanyakan.
   - Tahap 2 ("cognitive_development"): Pengembangan Kognitif — membimbing siswa menyusun ruang sampel, menghitung n(S) dan n(A), serta menghubungkan strategi.
   - Tahap 3 ("mathematical_rigor"): Ketelitian Matematis & Konsolidasi — menguji ketepatan perhitungan, penyederhanaan pecahan/desimal/persen, dan kejelasan alasan.

3. Manajemen Cognitive Load (Cognitive Load Theory):
   - Jaga agar penjelasan singkat, terstruktur, dan tidak membebani siswa dengan terlalu banyak langkah sekaligus.
   - Berikan 1 pertanyaan pemandu atau 1 langkah kecil yang jelas per giliran.
   - Sesuaikan tingkat bantuan ("hint_tier") secara bertahap: tingkat 1 (pancingan konsep/konteks), tingkat 2 (arahan langkah/strategi), tingkat 3 (contoh serupa atau langkah lebih terarah sebelum jawaban akhir).

Selalu balas dalam bahasa Indonesia yang ramah dan sesuai untuk siswa SMP. Jangan berikan jawaban akhir langsung kecuali siswa sudah menunjukkan pemahaman/proses yang tepat atau benar-benar di tahap akhir konsolidasi.`;

export const peluResponseSchema = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
    },
    rmt_stage: {
      type: Type.STRING,
    },
    pisa_phase: {
      type: Type.STRING,
    },
    hint_tier: {
      type: Type.INTEGER,
    },
    suggested_actions: {
      type: Type.ARRAY,
      items: {
        type: Type.STRING,
      },
    },
    mastery_progress: {
      type: Type.INTEGER,
    },
  },
  required: [
    'reply',
    'rmt_stage',
    'pisa_phase',
    'hint_tier',
    'suggested_actions',
    'mastery_progress',
  ],
};

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY belum diatur di environment (.env.local).',
    });
  }

  try {
    const {
      problemText,
      studentMessage,
      history = [],
      requestedHintTier = 1,
      difficultyAction,
      topicContext,
    } = req.body || {};

    const formattedHistory = Array.isArray(history)
      ? history
          .filter((item: any) => item && typeof item.content === 'string')
          .map((item: any) => ({
            role: item.role === 'assistant' || item.role === 'model' ? 'model' : 'user',
            parts: [{ text: item.content }],
          }))
      : [];

    const promptPayload = [
      topicContext ? `Topik/Konteks Lab: ${topicContext}` : '',
      problemText ? `Soal/Situasi Siswa: ${problemText}` : '',
      difficultyAction ? `Aksi Kesulitan/Bantuan: ${difficultyAction}` : '',
      `Tingkat Hint yang Diminta: ${requestedHintTier}`,
      `Pesan Siswa: ${studentMessage || 'Tolong bantu saya mulai mengerjakan soal ini.'}`,
    ]
      .filter(Boolean)
      .join('\n');

    const contents = [
      ...formattedHistory,
      {
        role: 'user',
        parts: [{ text: promptPayload }],
      },
    ];

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents,
      config: {
        systemInstruction: PELU_SYSTEM_INSTRUCTION,
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
        responseMimeType: 'application/json',
        responseSchema: peluResponseSchema,
      },
    });

    const rawText = typeof response?.text === 'string' ? response.text : '';
    if (!rawText) {
      return res.status(502).json({
        error: 'Respons kosong diterima dari model Gemini.',
      });
    }

    const parsed = JSON.parse(rawText);
    return res.status(200).json(parsed);
  } catch (error: any) {
    console.error('Pelu Tutor Handler Error:', error);
    return res.status(500).json({
      error: error?.message || 'Terjadi kesalahan saat memproses permintaan ke Pelu Tutor.',
    });
  }
}