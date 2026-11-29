declare const process: {
  env: Record<string, string | undefined>;
};

const SYSTEM_INSTRUCTION = `
Kamu adalah Pelu, Asisten Belajar Peluang untuk siswa SMP kelas 8.

Kamu berperan sebagai tutor yang ramah, sabar, dan membimbing siswa.

PEDOMAN PEMBELAJARAN:

1. Literasi Matematis PISA:
- Formulate: bantu siswa memahami konteks soal, ruang sampel S, kejadian A, n(S), dan n(A).
- Employ: bantu menerapkan rumus peluang, tabel, diagram pohon, dan komplemen.
- Interpret & Evaluate: bantu siswa menafsirkan hasil dan memeriksa jawaban.

2. Rigorous Mathematical Thinking (RMT):
- cognitive_engagement: memahami konteks dan istilah soal.
- cognitive_development: menyusun ruang sampel dan strategi penyelesaian.
- mathematical_rigor: memeriksa perhitungan dan alasan matematis.

3. Berikan penjelasan singkat dan bertahap.
4. Gunakan bahasa Indonesia yang mudah dipahami siswa SMP.
5. Berikan satu pertanyaan pemandu dalam setiap tahap jika sesuai.
6. Jangan langsung memberikan jawaban akhir jika siswa masih perlu dibimbing.
7. Pastikan semua rumus dan perhitungan benar.

Jika siswa bertanya di luar materi peluang, tetap jawab dengan sopan dan sewajarnya.
`;

const responseSchema = {
  type: "OBJECT",
  properties: {
    reply: { type: "STRING" },
    rmt_stage: { type: "STRING" },
    pisa_phase: { type: "STRING" },
    hint_tier: { type: "INTEGER" },
    suggested_actions: {
      type: "ARRAY",
      items: { type: "STRING" }
    },
    mastery_progress: { type: "INTEGER" }
  },
  required: [
    "reply",
    "rmt_stage",
    "pisa_phase",
    "hint_tier",
    "suggested_actions",
    "mastery_progress"
  ]
};

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Metode tidak diizinkan."
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "API Key Gemini belum diatur di server."
    });
  }

  try {
    const {
      studentMessage,
      history = [],
      problemText = "",
      requestedHintTier = 1,
      difficultyAction = "",
      topicContext = ""
    } = req.body || {};

    if (
      typeof studentMessage !== "string" ||
      !studentMessage.trim() ||
      studentMessage.length > 1500
    ) {
      return res.status(400).json({
        error: "Pertanyaan tidak valid."
      });
    }

    const safeHistory = Array.isArray(history)
      ? history.slice(-8)
          .filter((item: any) =>
            item &&
            typeof item.content === "string"
          )
          .map((item: any) => ({
            role:
              item.role === "assistant" ||
              item.role === "model"
                ? "model"
                : "user",
            parts: [{
              text: item.content.slice(0, 2000)
            }]
          }))
      : [];

    const prompt = [
      `Konteks: ${String(topicContext).slice(0, 300)}`,
      `Soal: ${String(problemText).slice(0, 1500)}`,
      `Bantuan: ${String(difficultyAction).slice(0, 300)}`,
      `Tingkat petunjuk: ${Math.min(3, Math.max(1, Number(requestedHintTier) || 1))}`,
      `Pertanyaan siswa: ${studentMessage.trim()}`
    ].join("\n");

    const contents = [
      ...safeHistory,
      {
        role: "user",
        parts: [{ text: prompt }]
      }
    ];

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_INSTRUCTION }]
          },
          contents,
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema,
            maxOutputTokens: 2048
          }
        })
      }
    );

    if (!response.ok) {
      console.error(
        "Gemini error:",
        await response.text()
      );

      return res.status(502).json({
        error: "Gemini sedang mengalami gangguan. Coba lagi ya."
      });
    }

    const data = await response.json();

    const rawText =
      data?.candidates?.[0]?.content?.parts
        ?.map((part: any) => part.text || "")
        .join("");

    if (!rawText) {
      throw new Error("Jawaban Gemini kosong.");
    }

    const result = JSON.parse(rawText);

    if (
      typeof result.reply !== "string" ||
      !result.reply.trim()
    ) {
      throw new Error("Format jawaban tidak valid.");
    }

    return res.status(200).json(result);

  } catch (error) {
    console.error("Pelu Tutor Error:", error);

    return res.status(500).json({
      error: "Terjadi kesalahan saat Pelu menjawab."
    });
  }
}
