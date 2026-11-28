const PELU_CASES = [
  {
    title: "Kasus 1: 2 Koin Bersamaan",
    problem: "Dua koin dilempar sekaligus. Berapa peluang muncul paling sedikit $1$ sisi Angka?",
    steps: [
      { label: "Langkah 1 — Ruang Sampel", text: "Semua kemungkinan hasil $2$ koin adalah $S = \\{(A,A), (A,G), (G,A), (G,G)\\}$, sehingga $n(S) = 4$." },
      { label: "Langkah 2 — Kejadian Diminta", text: "Paling sedikit $1$ Angka mencakup $\\{(A,A), (A,G), (G,A)\\}$, jadi $n(A) = 3$." },
      { label: "Langkah 3 — Hitung Peluang", text: "$P(A) = \\frac{n(A)}{n(S)} = \\frac{3}{4}$ (atau $0,75$)." }
    ]
  },
  {
    title: "Kasus 2: Kantong Kelereng",
    problem: "Kantong berisi $6$ kelereng merah, $4$ kuning, dan $2$ hijau. Diambil $1$ kelereng acak. Berapa peluang terambil kuning?",
    steps: [
      { label: "Langkah 1 — Total Kelereng n(S)", text: "$n(S) = 6 + 4 + 2 = 12$ kelereng." },
      { label: "Langkah 2 — Banyak Kelereng Kuning", text: "$n(\\text{Kuning}) = 4$." },
      { label: "Langkah 3 — Sederhanakan Pecahan", text: "$P(\\text{Kuning}) = \\frac{4}{12} = \\frac{1}{3}$." }
    ]
  },
  {
    title: "Kasus 3: Peluang Komplemen",
    problem: "Peluang siswa terpilih menjadi ketua kelas adalah $0,15$. Berapa peluang ia <strong>tidak terpilih</strong>?",
    steps: [
      { label: "Langkah 1 — Rumus Komplemen", text: "$P(A^c) = 1 - P(A)$." },
      { label: "Langkah 2 — Hitung Selisih", text: "$1 - 0,15 = 0,85$ (atau $85\\%$)." }
    ]
  }
];

const QUICK_CHAT_PROMPTS = [
  "Apa beda peluang teoritik dan empirik?",
  "Cara menghitung peluang 2 dadu?",
  "Jelaskan peluang komplemen dengan contoh",
  "Tips belajar cepat supaya tidak lupa rumus",
  "Fakta menarik tentang matematika"
];

function formatNowTime() {
  return new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

function escapeHtmlText(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function tryEvalSimpleMath(raw) {
  const cleaned = raw.toLowerCase().replace(/,/g, ".").replace(/×/g, "*").replace(/÷/g, "/").replace(/\^/g, "**");
  const match = cleaned.match(/^(?:berapa\s+(?:hasil\s+)?(?:dari\s+)?|hitung\s+)?([0-9+\-*/().\s**]+?)\??$/);
  if (!match) return null;
  const expr = match[1].trim();
  if (!/^[0-9+\-*/().\s**]+$/.test(expr) || !/[+\-*/**]/.test(expr)) return null;
  try {
    const val = Function(`"use strict"; return (${expr});`)();
    if (typeof val === "number" && Number.isFinite(val)) {
      const formatted = Number.isInteger(val) ? String(val) : String(Number(val.toFixed(4))).replace(".", ",");
      return `Hasil dari <strong>${escapeHtmlText(expr)}</strong> adalah <strong>${formatted}</strong>.`;
    }
  } catch (_) {}
  return null;
}

function localPeluFallback(q, student) {
  const lower = q.toLowerCase().trim();
  const nama = student?.name || "Teman";

  const mathRes = tryEvalSimpleMath(q);
  if (mathRes) return mathRes;

  if (/^(halo|hai|hi|hello|pagi|siang|sore|malam|assalamualaikum)/.test(lower)) {
    return `Halo <strong>${nama}</strong>! Senang mengobrol denganmu. Ada topik pelajaran, soal peluang, atau pertanyaan umum yang ingin kamu bahas hari ini?`;
  }
  if (lower.includes("empirik") || lower.includes("teoritik")) {
    return "<strong>Peluang teoritik</strong> dihitung dari analisis ruang sampel $P(A) = \\frac{n(A)}{n(S)}$ sebelum percobaan dilakukan, sedangkan <strong>peluang empirik</strong> dihitung dari hasil percobaan nyata $f_r = \\frac{\\text{frekuensi muncul}}{\\text{banyak percobaan}}$.";
  }
  if (lower.includes("komplemen") || lower.includes("tidak")) {
    return "<strong>Peluang komplemen</strong> adalah peluang kejadian <em>tidak</em> terjadi: $P(A^c) = 1 - P(A)$. Contoh: jika peluang hujan $0,3$, maka peluang tidak hujan $= 1 - 0,3 = 0,7$.";
  }
  if (lower.includes("dadu") || lower.includes("koin") || lower.includes("ruang sampel")) {
    return "Banyak ruang sampel: $1$ koin $\\rightarrow 2$, $2$ koin $\\rightarrow 4$, $1$ dadu $\\rightarrow 6$, dan $2$ dadu $\\rightarrow 36$. Selalu tentukan $n(S)$ lalu hitung $n(A)$!";
  }
  if (lower.includes("tips") || lower.includes("belajar") || lower.includes("fokus") || lower.includes("lupa rumus")) {
    return `Saran belajar efektif untuk <strong>${nama}</strong>: (1) pahami makna konsep dulu sebelum menghafal rumus, (2) kerjakan soal bertahap dari mudah ke sulit, dan (3) selingi belajar dengan istirahat singkat 5–10 menit.`;
  }
  if (lower.includes("matematika") || lower.includes("fakta")) {
    return "Fakta menarik: konsep <strong>peluang</strong> awalnya berkembang dari diskusi masalah permainan dadu dan kartu pada abad ke-17 sebelum menjadi fondasi penting statistika, sains data, dan kecerdasan buatan.";
  }

  return `Pertanyaan yang bagus, <strong>${nama}</strong>! Untuk pertanyaan "<em>${escapeHtmlText(q)}</em>": jika terkait peluang atau matematika, pastikan kita mengidentifikasi informasi yang diketahui, rumus/aturan yang dipakai, lalu hitung langkah demi langkah. Jika kamu menyimpan Gemini API Key di atas, Pelu juga bisa menjawab topik umum secara lebih luas.`;
}