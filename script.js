const STORAGE_KEY = 'peluangin_lab_state_v1';
const GEMINI_API_KEY_STORAGE = 'peluangin_gemini_api_key_v1';

/* -------------------------------------------------------------------
   1. STATE UTAMA & PERSISTENSI LOCALSTORAGE
-------------------------------------------------------------------- */
const defaultState = {
  student: {
    name: "",
    level: "Kelas 8 SMP",
    className: ""
  },
  stars: 0,
  coins: 0,
  materiChecks: [false, false, false, false],
  pretest: {
    score: null,
    correct: 0,
    total: 6,
    weakTopics: []
  },
  latihanSolved: [],
  game: {
    highCoins: 0,
    highStars: 0
  },
  posttest: {
    score: null,
    correct: 0,
    total: 8
  }
};

let state = JSON.parse(JSON.stringify(defaultState));

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    state = {
      ...JSON.parse(JSON.stringify(defaultState)),
      ...parsed,
      student: { ...defaultState.student, ...(parsed.student || {}) },
      pretest: { ...defaultState.pretest, ...(parsed.pretest || {}) },
      game: { ...defaultState.game, ...(parsed.game || {}) },
      posttest: { ...defaultState.posttest, ...(parsed.posttest || {}) },
      materiChecks: Array.isArray(parsed.materiChecks) ? parsed.materiChecks : [false, false, false, false],
      latihanSolved: Array.isArray(parsed.latihanSolved) ? parsed.latihanSolved : []
    };
  } catch (err) {
    console.warn("Gagal memuat localStorage:", err);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn("Gagal menyimpan localStorage:", err);
  }
  syncHudBadges();
}

function syncHudBadges() {
  const starText = `${state.stars} ★`;
  const coinText = `${state.coins}`;

  const menuStar = document.getElementById("starPointsLabel");
  const modStar = document.getElementById("moduleStarCount");
  const menuCoin = document.getElementById("coinLabel");
  const modCoin = document.getElementById("moduleCoinCount");

  if (menuStar) menuStar.textContent = starText;
  if (modStar) modStar.textContent = starText;
  if (menuCoin) menuCoin.textContent = coinText;
  if (modCoin) modCoin.textContent = coinText;

  const doneMateri = state.materiChecks.filter(Boolean).length;
  const bMateri = document.getElementById("menuBadgeMateri");
  const bPretest = document.getElementById("menuBadgePretest");
  const bLatihan = document.getElementById("menuBadgeLatihan");
  const bPosttest = document.getElementById("menuBadgePosttest");
  const bGame = document.getElementById("menuBadgeGame");

  if (bMateri) bMateri.textContent = `${doneMateri}/4 Cek`;
  if (bPretest) bPretest.textContent = state.pretest.score !== null ? `Skor ${state.pretest.score}` : "Belum Tes";
  if (bLatihan) bLatihan.textContent = `${state.latihanSolved.length}/9 Soal`;
  if (bPosttest) bPosttest.textContent = state.posttest.score !== null ? `Skor ${state.posttest.score}` : "Belum Tes";
  if (bGame) bGame.textContent = `${state.coins} Koin`;
}

function addStars(amount) {
  state.stars = Math.max(0, state.stars + amount);
  saveState();
}

function addCoins(amount) {
  state.coins = Math.max(0, state.coins + amount);
  if (state.coins > state.game.highCoins) {
    state.game.highCoins = state.coins;
  }
  saveState();
}

function getGeminiApiKey() {
  try {
    return (localStorage.getItem(GEMINI_API_KEY_STORAGE) || "").trim();
  } catch (_) {
    return "";
  }
}

function saveGeminiApiKeyFromUI() {
  const inp = document.getElementById("peluApiKeyInput");
  if (!inp) return;
  const val = inp.value.trim();
  try {
    if (val) {
      localStorage.setItem(GEMINI_API_KEY_STORAGE, val);
      showToast("Gemini API Key tersimpan di browser ini", "🔑");
    } else {
      localStorage.removeItem(GEMINI_API_KEY_STORAGE);
      showToast("Gemini API Key dihapus (mode lokal aktif)", "🔓");
    }
  } catch (_) {
    showToast("Gagal menyimpan API Key di browser", "⚠️");
  }
}

function renderMath(el = document.body) {
  if (window.renderMathInElement) {
    try {
      renderMathInElement(el, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "$", right: "$", display: false }
        ],
        throwOnError: false
      });
    } catch (_) {}
  }
}

/* -------------------------------------------------------------------
   2. WEB AUDIO API (MUSIK LATAR & EFEK SUARA)
-------------------------------------------------------------------- */
const audio = {
  ctx: null,
  enabled: false,
  timer: null,
  step: 0,
  notes: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33],

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  },

  tone(freq, dur = 0.14, type = "sine", vol = 0.06, delay = 0) {
    if (!this.enabled) return;
    this.ensure();
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  },

  click() { this.tone(640, 0.07, "triangle", 0.06); },
  roll() {
    this.tone(440, 0.06, "sine", 0.05, 0);
    this.tone(554, 0.06, "sine", 0.05, 0.06);
    this.tone(660, 0.09, "triangle", 0.07, 0.12);
  },
  correct() {
    this.tone(523.25, 0.11, "triangle", 0.09, 0);
    this.tone(659.25, 0.11, "triangle", 0.09, 0.09);
    this.tone(783.99, 0.2, "triangle", 0.1, 0.18);
  },
  wrong() {
    this.tone(311, 0.15, "sawtooth", 0.05, 0);
    this.tone(261, 0.22, "sawtooth", 0.05, 0.12);
  },

  startMusic() {
    this.stopMusic();
    this.timer = setInterval(() => {
      if (!this.enabled) return;
      const f = this.notes[this.step % this.notes.length];
      this.tone(f, 0.35, "sine", 0.018);
      this.step++;
    }, 620);
  },

  stopMusic() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
};

function toggleSound() {
  audio.enabled = !audio.enabled;
  const icon = audio.enabled ? "🔊" : "🔇";
  const label = audio.enabled ? "Suara Aktif" : "Suara";

  const soundIcon = document.getElementById("soundIcon");
  const soundText = document.getElementById("soundText");
  if (soundIcon) soundIcon.textContent = icon;
  if (soundText) soundText.textContent = label;
  document.querySelectorAll(".sound-sync-icon").forEach(el => (el.textContent = icon));

  if (audio.enabled) {
    audio.ensure();
    audio.click();
    audio.startMusic();
    showToast("Musik latar & efek suara aktif", "🎵");
  } else {
    audio.stopMusic();
    showToast("Suara dimatikan", "🔇");
  }
}

/* -------------------------------------------------------------------
   3. UTILITAS TOAST & NAVIGASI HALAMAN
-------------------------------------------------------------------- */
let autoEnterFromLogin = false;

function showToast(text, icon = "✨") {
  const box = document.getElementById("toastNotification");
  document.getElementById("toastText").textContent = text;
  document.getElementById("toastIcon").textContent = icon;
  box.classList.remove("hidden");
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => box.classList.add("hidden"), 2700);
}

function showStarStatus() {
  audio.click();
  showToast(`Kamu punya ${state.stars} ★ dan ${state.coins} Koin!`, "⭐");
}

function applyStudentHeader() {
  const greetingEl = document.getElementById("menuStudentGreeting");
  const tagEl = document.getElementById("menuStudentClassTag");
  if (greetingEl) greetingEl.textContent = state.student.name || "Siswa";
  if (tagEl) tagEl.textContent = `${state.student.level || "Kelas 8 SMP"} • ${state.student.className || "8A"}`;
}

function enterMainMenu() {
  applyStudentHeader();
  syncHudBadges();
  document.body.classList.remove("mode-login");
  document.body.classList.add("mode-app");
  document.getElementById("view-login").classList.add("hidden");
  document.getElementById("view-module").classList.add("hidden");
  document.getElementById("view-menu").classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function handleLogin(e) {
  e.preventDefault();
  const name = document.getElementById("inputNama").value.trim();
  const level = document.getElementById("inputJenjang").value;
  const cls = document.getElementById("inputKelas").value.trim();

  if (!name || !cls) {
    showToast("Isi Nama Lengkap dan Kelasmu dulu ya!", "⚠️");
    return;
  }

  const isFirstTime = !state.student.name;
  state.student = { name, level, className: cls.toUpperCase() };
  if (isFirstTime) {
    state.stars += 5;
  }
  autoEnterFromLogin = true;
  saveState();

  audio.click();
  enterMainMenu();
  showToast(
    isFirstTime
      ? `Halo ${state.student.name}! Selamat datang di Peluangin! Lab (+5 ★)`
      : `Selamat datang kembali, ${state.student.name}!`,
    "🦉"
  );
}

function logoutToLogin() {
  audio.click();
  clearInterval(pretestSession.interval);
  autoEnterFromLogin = false;
  document.body.classList.remove("mode-app");
  document.body.classList.add("mode-login");
  document.getElementById("view-menu").classList.add("hidden");
  document.getElementById("view-module").classList.add("hidden");
  document.getElementById("view-login").classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function backToMenu() {
  audio.click();
  clearInterval(pretestSession.interval);
  applyStudentHeader();
  syncHudBadges();
  document.body.classList.remove("mode-login");
  document.body.classList.add("mode-app");
  document.getElementById("view-module").classList.add("hidden");
  document.getElementById("view-login").classList.add("hidden");
  document.getElementById("view-menu").classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openModule(modName) {
  audio.click();
  syncHudBadges();
  document.body.classList.remove("mode-login");
  document.body.classList.add("mode-app");
  document.getElementById("view-login").classList.add("hidden");
  document.getElementById("view-menu").classList.add("hidden");
  document.getElementById("view-module").classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });

  const container = document.getElementById("moduleContentContainer");
  if (modName === "materi") renderMateriModule(container, currentMateriTab);
  else if (modName === "pretest") renderPretestIntro(container);
  else if (modName === "latihan") renderLatihanModule(container, currentLatihanLevel);
  else if (modName === "posttest") renderPosttestIntro(container);
  else if (modName === "simulasi") renderSimulasiModule(container);
  else if (modName === "evaluasi") renderEvaluasiModule(container);
  else if (modName === "game") renderGameIntro(container);
  else if (modName === "asisten") renderAsistenModule(container);

  renderMath(container);
}

/* -------------------------------------------------------------------
   4. MODUL 1: MATERI PELUANG
-------------------------------------------------------------------- */
let currentMateriTab = 0;

const MATERI_SUBTABS = [
  {
    tabLabel: "1. Eksperimen Acak",
    badge: "Sub-Bab 1 dari 4",
    title: "Eksperimen Acak, Titik Sampel, dan Kejadian",
    bodyHtml: `
      <p class="text-slate-600 text-sm sm:text-base leading-relaxed">
        <strong>Eksperimen Acak (Percobaan)</strong> adalah kegiatan yang hasilnya tidak dapat dipastikan sebelum dilakukan, meskipun seluruh kemungkinan hasilnya dapat didaftar. Setiap hasil tunggal disebut <strong>Titik Sampel</strong>, dan himpunan syarat tertentu disebut <strong>Kejadian ($A$)</strong>.
      </p>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="p-5 rounded-3xl bg-[#F8F7FC] border border-purple-100">
          <div class="text-2xl mb-2">🎲</div>
          <h3 class="font-display font-extrabold text-base text-[#2E234E] mb-1">Percobaan Acak</h3>
          <p class="text-xs text-slate-600 leading-relaxed">Contoh: melempar 1 koin, mengocok dadu 6 sisi, atau mengambil 1 bola tertutup dari kantong.</p>
        </div>
        <div class="p-5 rounded-3xl bg-[#FFFBEB] border border-amber-200">
          <div class="text-2xl mb-2">🎯</div>
          <h3 class="font-display font-extrabold text-base text-[#2E234E] mb-1">Titik Sampel</h3>
          <p class="text-xs text-slate-600 leading-relaxed">Setiap anggota tunggal ruang sampel. Pada dadu 6 sisi, muncul angka $3$ adalah satu titik sampel.</p>
        </div>
        <div class="p-5 rounded-3xl bg-[#ECFDF5] border border-emerald-200">
          <div class="text-2xl mb-2">✨</div>
          <h3 class="font-display font-extrabold text-base text-[#2E234E] mb-1">Kejadian ($A$)</h3>
          <p class="text-xs text-slate-600 leading-relaxed">Himpunan bagian dari ruang sampel, misalnya kejadian mata dadu genap: $A = \\{2, 4, 6\\}$.</p>
        </div>
      </div>
    `,
    checkQ: "Manakah yang merupakan himpunan kejadian munculnya <strong>bilangan prima</strong> pada pelemparan 1 dadu?",
    checkOpts: ["$\\{1, 3, 5\\}$", "$\\{2, 3, 5\\}$", "$\\{2, 4, 6\\}$"],
    checkAns: 1,
    checkExp: "Bilangan prima antara 1 dan 6 adalah $2$, $3$, dan $5$ (angka $1$ bukan bilangan prima)."
  },
  {
    tabLabel: "2. Ruang Sampel (S)",
    badge: "Sub-Bab 2 dari 4",
    title: "Menentukan Ruang Sampel ($S$) & Banyak Anggota $n(S)$",
    bodyHtml: `
      <p class="text-slate-600 text-sm sm:text-base leading-relaxed">
        <strong>Ruang Sampel ($S$)</strong> memuat seluruh titik sampel yang mungkin terjadi, sedangkan <strong>$n(S)$</strong> menyatakan banyaknya anggota ruang sampel.
      </p>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="p-5 rounded-3xl bg-[#F8F7FC] border border-purple-100 space-y-2">
          <h3 class="font-display font-extrabold text-base text-[#2E234E]">2 Koin Bersamaan ($n(S) = 4$)</h3>
          <p class="text-xs text-slate-600 leading-relaxed">
            Dengan diagram pohon/daftar pasangan: $S = \\{(A,A), (A,G), (G,A), (G,G)\\}$. Banyak titik sampelnya $n(S) = 2^2 = 4$.
          </p>
        </div>
        <div class="p-5 rounded-3xl bg-[#FDF2F8] border border-pink-200 space-y-2">
          <h3 class="font-display font-extrabold text-base text-[#2E234E]">2 Dadu Bersamaan ($n(S) = 36$)</h3>
          <p class="text-xs text-slate-600 leading-relaxed">
            Dengan tabel silang $(d_1, d_2)$ untuk $d_1, d_2 \\in \\{1,2,3,4,5,6\\}$, diperoleh $n(S) = 6 \\times 6 = 36$ pasangan titik sampel.
          </p>
        </div>
      </div>
    `,
    checkQ: "Berapakah banyaknya titik sampel $n(S)$ jika <strong>1 koin</strong> dan <strong>1 dadu</strong> dilempar bersamaan?",
    checkOpts: ["$8$ titik sampel", "$12$ titik sampel", "$36$ titik sampel"],
    checkAns: 1,
    checkExp: "Koin memiliki $2$ hasil dan dadu memiliki $6$ hasil, sehingga $n(S) = 2 \\times 6 = 12$."
  },
  {
    tabLabel: "3. Teoritik & Empirik",
    badge: "Sub-Bab 3 dari 4",
    title: "Peluang Teoritik vs. Peluang Empirik",
    bodyHtml: `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="p-5 rounded-3xl bg-[#FFFBEB] border border-amber-200 space-y-2">
          <h3 class="font-display font-extrabold text-base text-[#2E234E]">Peluang Teoritik $P(A)$</h3>
          <p class="text-xs text-slate-600 leading-relaxed">
            Dihitung berdasarkan analisis matematis ruang sampel dengan peluang titik sampel yang merata ($0 \\le P(A) \\le 1$):
          </p>
          <div class="p-3 rounded-2xl bg-white border border-amber-200 text-center font-bold text-[#5B52E5]">
            $$P(A) = \\frac{n(A)}{n(S)}$$
          </div>
        </div>
        <div class="p-5 rounded-3xl bg-[#ECFDF5] border border-emerald-200 space-y-2">
          <h3 class="font-display font-extrabold text-base text-[#2E234E]">Peluang Empirik ($f_r$)</h3>
          <p class="text-xs text-slate-600 leading-relaxed">
            Frekuensi relatif dari hasil percobaan nyata sebanyak $N$ kali. Semakin besar $N$, $f_r(A)$ cenderung mendekati $P(A)$:
          </p>
          <div class="p-3 rounded-2xl bg-white border border-emerald-200 text-center font-bold text-emerald-700">
            $$f_r(A) = \\frac{n(A)}{N}$$
          </div>
        </div>
      </div>
    `,
    checkQ: "Koin dilempar $50$ kali dan muncul sisi Gambar $28$ kali. Berapakah <strong>peluang empirik</strong> sisi Gambar?",
    checkOpts: ["$0,50$", "$0,56$", "$0,44$"],
    checkAns: 1,
    checkExp: "Peluang empirik $= \\frac{28}{50} = 0,56$."
  },
  {
    tabLabel: "4. Peluang Komplemen",
    badge: "Sub-Bab 4 dari 4",
    title: "Peluang Komplemen Suatu Kejadian ($A^c$)",
    bodyHtml: `
      <p class="text-slate-600 text-sm sm:text-base leading-relaxed">
        <strong>Komplemen kejadian $A$</strong> ($A^c$) adalah kejadian <strong>bukan $A$</strong>. Karena kejadian $A$ pasti terjadi atau tidak terjadi, jumlah peluangnya selalu $1$:
      </p>
      <div class="p-4 rounded-2xl bg-[#F8F7FC] border border-purple-200 text-center font-bold text-[#2E234E]">
        $$P(A^c) = 1 - P(A)$$
      </div>
      <p class="text-xs sm:text-sm text-slate-600">
        <strong>Contoh:</strong> Jika peluang hujan hari ini $0,35$, maka peluang tidak hujan adalah $1 - 0,35 = 0,65$.
      </p>
    `,
    checkQ: "Peluang seorang pemanah mengenai sasaran adalah $\\frac{3}{8}$. Berapakah peluang ia <strong>tidak mengenai sasaran</strong>?",
    checkOpts: ["$\\frac{3}{8}$", "$\\frac{5}{8}$", "$\\frac{8}{3}$"],
    checkAns: 1,
    checkExp: "$P(\\text{Meleset}) = 1 - \\frac{3}{8} = \\frac{5}{8}$."
  }
];

function renderMateriModule(container, subIdx = 0) {
  currentMateriTab = subIdx;
  const item = MATERI_SUBTABS[subIdx];
  const alreadyChecked = !!state.materiChecks[subIdx];

  container.innerHTML = `
    <div class="bg-white rounded-[28px] p-6 sm:p-9 shadow-login-card border border-purple-100 space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span class="inline-block px-3 py-1 rounded-full bg-[#F3E8FF] text-[#6B21A8] font-extrabold text-xs mb-1.5">
            ${item.badge} • ${state.student.level.toUpperCase()}
          </span>
          <h2 class="font-display font-black text-xl sm:text-2xl text-[#2E234E]">${item.title}</h2>
        </div>
        <span class="px-3.5 py-1.5 rounded-2xl text-xs font-extrabold ${alreadyChecked ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}">
          ${alreadyChecked ? "✅ Sub-Bab Terkuasai" : "Belum Dicek"}
        </span>
      </div>

      <div class="flex flex-wrap gap-2">
        ${MATERI_SUBTABS.map((m, idx) => `
          <button
            type="button"
            onclick="selectMateriSubtab(${idx})"
            class="px-3.5 py-2 rounded-2xl text-xs font-extrabold transition ${
              idx === subIdx
                ? "bg-[#5B52E5] text-white shadow-sm"
                : "bg-[#F8F7FC] text-[#2E234E] border border-purple-100 hover:bg-purple-50"
            }"
          >
            ${m.tabLabel} ${state.materiChecks[idx] ? "✓" : ""}
          </button>
        `).join("")}
      </div>

      <div class="space-y-4">
        ${item.bodyHtml}
      </div>

      <div class="p-5 rounded-3xl bg-[#F8F7FC] border border-purple-200/80 space-y-3">
        <div class="text-xs font-extrabold uppercase text-[#5B52E5]">Mini-Cek Pemahaman (+10 ★ saat pertama kali benar)</div>
        <p class="font-bold text-sm sm:text-base text-[#2E234E]">${item.checkQ}</p>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          ${item.checkOpts.map((opt, idx) => `
            <button
              type="button"
              onclick="verifyMateriCheck(${subIdx}, ${idx})"
              class="p-3 rounded-2xl bg-white border-2 border-slate-200 hover:border-[#5B52E5] font-bold text-xs sm:text-sm text-[#2E234E] transition"
            >
              ${opt}
            </button>
          `).join("")}
        </div>
        <div id="materiCheckFeedback" class="hidden p-3.5 rounded-2xl text-xs sm:text-sm font-semibold"></div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onclick="selectMateriSubtab(${Math.max(0, subIdx - 1)})"
          ${subIdx === 0 ? "disabled" : ""}
          class="px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-[#2E234E] font-bold text-xs sm:text-sm disabled:opacity-40 transition"
        >
          ← Sub-Bab Sebelumnya
        </button>
        ${subIdx < MATERI_SUBTABS.length - 1 ? `
          <button
            type="button"
            onclick="selectMateriSubtab(${subIdx + 1})"
            class="px-5 py-2.5 rounded-2xl bg-[#5B52E5] hover:bg-[#4B42D6] text-white font-bold text-xs sm:text-sm shadow transition"
          >
            Sub-Bab Berikutnya →
          </button>
        ` : `
          <button
            type="button"
            onclick="openModule('simulasi')"
            class="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow transition"
          >
            Coba Simulasi Peluang →
          </button>
        `}
      </div>
    </div>
  `;
  renderMath(container);
}

function selectMateriSubtab(idx) {
  audio.click();
  renderMateriModule(document.getElementById("moduleContentContainer"), idx);
}

function verifyMateriCheck(subIdx, chosenIdx) {
  const item = MATERI_SUBTABS[subIdx];
  const fb = document.getElementById("materiCheckFeedback");
  fb.classList.remove("hidden");

  if (chosenIdx === item.checkAns) {
    audio.correct();
    let bonusMsg = "";
    if (!state.materiChecks[subIdx]) {
      state.materiChecks[subIdx] = true;
      addStars(10);
      bonusMsg = " (+10 ★)";
    }
    saveState();
    fb.className = "p-3.5 rounded-2xl text-xs sm:text-sm font-semibold bg-emerald-50 border border-emerald-300 text-emerald-900";
    fb.innerHTML = `✅ Benar${bonusMsg}! ${item.checkExp}`;
  } else {
    audio.wrong();
    fb.className = "p-3.5 rounded-2xl text-xs sm:text-sm font-semibold bg-rose-50 border border-rose-300 text-rose-900";
    fb.innerHTML = `❌ Belum tepat. ${item.checkExp}`;
  }
  renderMath(fb);
}

/* -------------------------------------------------------------------
   5. BANK SOAL & PRETEST
-------------------------------------------------------------------- */
const QUESTION_BANK = [
  {
    topic: "Eksperimen Acak",
    q: "Manakah yang merupakan contoh <strong>eksperimen acak</strong> dalam matematika?",
    opts: [
      "Menghitung keliling persegi bersisi $4\\text{ cm}$",
      "Mengambil $1$ bola tertutup dari kotak berisi bola merah dan biru",
      "Menentukan nilai $2 + 3$",
      "Mengubah $2\\text{ km}$ menjadi meter"
    ],
    ans: 1,
    exp: "Mengambil bola secara tertutup memiliki beberapa hasil yang tidak dapat dipastikan sebelum percobaan dilakukan."
  },
  {
    topic: "Ruang Sampel",
    q: "Banyaknya titik sampel $n(S)$ pada pelemparan $3$ koin logam secara bersamaan adalah...",
    opts: ["$3$", "$6$", "$8$", "$12$"],
    ans: 2,
    exp: "Untuk $3$ koin masing-masing $2$ sisi, $n(S) = 2^3 = 8$."
  },
  {
    topic: "Ruang Sampel",
    q: "Dua dadu $6$ sisi dilempar bersamaan. Banyaknya titik sampel berjumlah mata dadu $7$ adalah...",
    opts: ["$4$", "$5$", "$6$", "$7$"],
    ans: 2,
    exp: "Pasangan berjumlah $7$ adalah $(1,6), (2,5), (3,4), (4,3), (5,2), (6,1)$ sehingga ada $6$ titik sampel."
  },
  {
    topic: "Peluang Teoritik",
    q: "Sebuah dadu $6$ sisi dilempar sekali. Peluang teoritik muncul mata dadu faktor dari $6$ adalah...",
    opts: ["$\\frac{1}{6}$", "$\\frac{1}{3}$", "$\\frac{1}{2}$", "$\\frac{2}{3}$"],
    ans: 3,
    exp: "Faktor dari $6$ pada dadu adalah $\\{1, 2, 3, 6\\}$ ($4$ anggota), maka $P(A) = \\frac{4}{6} = \\frac{2}{3}$."
  },
  {
    topic: "Peluang Teoritik",
    q: "Kantong berisi $5$ kelereng merah, $3$ kuning, dan $2$ hijau. Peluang terambil kelereng kuning adalah...",
    opts: ["$\\frac{3}{10}$", "$\\frac{3}{7}$", "$\\frac{1}{3}$", "$\\frac{1}{2}$"],
    ans: 0,
    exp: "Total kelereng $n(S) = 10$ dan kuning $n(K) = 3$, jadi $P(K) = \\frac{3}{10}$."
  },
  {
    topic: "Peluang Empirik",
    q: "Dadu dilempar $120$ kali dan mata dadu $4$ muncul $24$ kali. Peluang empirik mata dadu $4$ adalah...",
    opts: ["$\\frac{1}{6}$", "$\\frac{1}{5}$", "$\\frac{1}{4}$", "$\\frac{2}{5}$"],
    ans: 1,
    exp: "Peluang empirik $= \\frac{24}{120} = \\frac{1}{5}$."
  },
  {
    topic: "Peluang Komplemen",
    q: "Peluang seorang siswa lulus ujian adalah $0,82$. Peluang siswa tersebut <strong>tidak lulus</strong> adalah...",
    opts: ["$0,12$", "$0,18$", "$0,28$", "$0,82$"],
    ans: 1,
    exp: "$P(\\text{Tidak Lulus}) = 1 - 0,82 = 0,18$."
  },
  {
    topic: "Peluang Komplemen",
    q: "Dua dadu dilempar sekali. Peluang muncul mata dadu <strong>bukan kembar</strong> adalah...",
    opts: ["$\\frac{1}{6}$", "$\\frac{5}{6}$", "$\\frac{31}{36}$", "$\\frac{1}{36}$"],
    ans: 1,
    exp: "Mata dadu kembar ada $6$ dari $36$ ($P = \\frac{1}{6}$), sehingga bukan kembar $= 1 - \\frac{1}{6} = \\frac{5}{6}$."
  }
];

let pretestSession = { list: [], idx: 0, answers: [], seconds: 0, interval: null };

function renderPretestIntro(container = document.getElementById("moduleContentContainer")) {
  clearInterval(pretestSession.interval);
  container.innerHTML = `
    <div class="bg-white rounded-[28px] p-7 sm:p-10 shadow-login-card border border-amber-200 text-center max-w-2xl mx-auto space-y-5">
      <div class="w-16 h-16 mx-auto rounded-3xl bg-[#FEF3C7] flex items-center justify-center text-3xl shadow-sm">📝</div>
      <span class="inline-block px-3.5 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] font-extrabold text-xs">
        PRETEST DIAGNOSTIK AWAL
      </span>
      <h2 class="font-display font-black text-2xl sm:text-3xl text-[#2E234E]">Ukur Pemahaman Awal Peluang</h2>
      <p class="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
        Kerjakan <strong>6 soal pilihan ganda acak</strong>. Hasil pretest akan menampilkan analisis topik yang perlu kamu perkuat.
      </p>
      ${state.pretest.score !== null ? `
        <div class="inline-block px-4 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-extrabold text-amber-900">
          Skor Pretest Tersimpan: ${state.pretest.score}/100 (${state.pretest.correct}/${state.pretest.total} benar)
        </div>
      ` : ""}
      <div class="pt-2">
        <button
          type="button"
          onclick="startPretestQuiz()"
          class="px-7 py-3.5 rounded-2xl bg-[#5B52E5] hover:bg-[#4B42D6] text-white font-bold text-sm shadow-lg transition"
        >
          Mulai Pretest Sekarang →
        </button>
      </div>
    </div>
  `;
}

function startPretestQuiz() {
  audio.click();
  clearInterval(pretestSession.interval);
  const picked = [...QUESTION_BANK].sort(() => Math.random() - 0.5).slice(0, 6);
  pretestSession = {
    list: picked,
    idx: 0,
    answers: new Array(picked.length).fill(null),
    seconds: 0,
    interval: setInterval(() => {
      pretestSession.seconds++;
      const el = document.getElementById("pretestTimerLabel");
      if (el) {
        const m = String(Math.floor(pretestSession.seconds / 60)).padStart(2, "0");
        const s = String(pretestSession.seconds % 60).padStart(2, "0");
        el.textContent = `${m}:${s}`;
      }
    }, 1000)
  };
  renderPretestQuestion();
}

function renderPretestQuestion() {
  const container = document.getElementById("moduleContentContainer");
  const qObj = pretestSession.list[pretestSession.idx];
  const total = pretestSession.list.length;
  const letters = ["A", "B", "C", "D"];

  container.innerHTML = `
    <div class="bg-white rounded-[28px] p-6 sm:p-9 shadow-login-card border border-amber-200 space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span class="inline-block px-3 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] font-extrabold text-xs mb-1">
            PRETEST • ${qObj.topic.toUpperCase()}
          </span>
          <h2 class="font-display font-black text-xl text-[#2E234E]">Soal ${pretestSession.idx + 1} dari ${total}</h2>
        </div>
        <span class="px-3.5 py-2 rounded-2xl bg-[#F8F7FC] border border-purple-100 font-mono font-bold text-xs text-[#2E234E]">
          ⏱ <span id="pretestTimerLabel">00:00</span>
        </span>
      </div>

      <div class="p-5 sm:p-6 rounded-3xl bg-[#F8F7FC] border border-purple-100">
        <p class="font-bold text-base sm:text-lg text-[#2E234E] leading-relaxed">${qObj.q}</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        ${qObj.opts.map((opt, idx) => {
          const chosen = pretestSession.answers[pretestSession.idx] === idx;
          return `
            <button
              type="button"
              onclick="choosePretestAns(${idx})"
              class="w-full text-left p-4 rounded-2xl border-2 transition flex items-center gap-3.5 ${
                chosen ? "border-[#5B52E5] bg-indigo-50/70" : "border-slate-200 hover:border-[#5B52E5] bg-white"
              }"
            >
              <span class="w-9 h-9 rounded-xl ${chosen ? "bg-[#5B52E5] text-white" : "bg-slate-100 text-[#2E234E]"} font-display font-extrabold text-sm flex items-center justify-center shrink-0">
                ${letters[idx]}
              </span>
              <span class="font-semibold text-sm sm:text-base text-[#2E234E]">${opt}</span>
            </button>
          `;
        }).join("")}
      </div>

      <div class="flex items-center justify-between pt-2">
        <button
          type="button"
          onclick="movePretest(-1)"
          ${pretestSession.idx === 0 ? "disabled" : ""}
          class="px-4 py-2.5 rounded-2xl bg-slate-100 text-[#2E234E] font-bold text-xs sm:text-sm disabled:opacity-40"
        >
          ← Sebelumnya
        </button>
        ${pretestSession.idx < total - 1 ? `
          <button
            type="button"
            onclick="movePretest(1)"
            class="px-5 py-2.5 rounded-2xl bg-[#5B52E5] hover:bg-[#4B42D6] text-white font-bold text-xs sm:text-sm shadow"
          >
            Berikutnya →
          </button>
        ` : `
          <button
            type="button"
            onclick="finishPretestQuiz()"
            class="px-6 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow"
          >
            Selesai & Lihat Analisis ✓
          </button>
        `}
      </div>
    </div>
  `;
  renderMath(container);
}

function choosePretestAns(idx) {
  audio.click();
  pretestSession.answers[pretestSession.idx] = idx;
  renderPretestQuestion();
}

function movePretest(delta) {
  audio.click();
  const next = pretestSession.idx + delta;
  if (next >= 0 && next < pretestSession.list.length) {
    pretestSession.idx = next;
    renderPretestQuestion();
  }
}

function finishPretestQuiz() {
  audio.correct();
  clearInterval(pretestSession.interval);
  let correct = 0;
  const weakSet = new Set();

  pretestSession.list.forEach((qObj, i) => {
    if (pretestSession.answers[i] === qObj.ans) {
      correct++;
    } else {
      weakSet.add(qObj.topic);
    }
  });

  const score = Math.round((correct / pretestSession.list.length) * 100);
  const weakTopics = Array.from(weakSet);
  state.pretest = { score, correct, total: pretestSession.list.length, weakTopics };
  addStars(correct * 5);
  saveState();

  const container = document.getElementById("moduleContentContainer");
  container.innerHTML = `
    <div class="bg-white rounded-[28px] p-7 sm:p-10 shadow-login-card border border-amber-200 max-w-2xl mx-auto space-y-6 text-center">
      <div class="w-20 h-20 mx-auto rounded-3xl bg-[#FEF3C7] flex items-center justify-center font-display font-black text-3xl text-[#2E234E]">
        ${score}
      </div>
      <div>
        <span class="inline-block px-3.5 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] font-extrabold text-xs mb-1.5">
          ANALISIS PRETEST SELESAI
        </span>
        <h2 class="font-display font-black text-2xl sm:text-3xl text-[#2E234E]">Skor Pretest: ${score} / 100</h2>
        <p class="text-sm text-slate-600 mt-1">
          Benar <strong>${correct} dari ${pretestSession.list.length}</strong> soal (+${correct * 5} ★).
        </p>
      </div>

      <div class="p-5 rounded-3xl bg-[#F8F7FC] border border-purple-100 text-left space-y-2">
        <div class="font-display font-extrabold text-sm text-[#2E234E]">🔍 Analisis Topik Fokus Belajar:</div>
        ${weakTopics.length === 0 ? `
          <p class="text-xs sm:text-sm text-emerald-700 font-semibold">Mantap! Semua soal pretest terjawab benar. Kamu bisa langsung ke Simulasi, Latihan, atau Posttest.</p>
        ` : `
          <p class="text-xs sm:text-sm text-slate-600">Topik yang sebaiknya kamu ulang dulu di Materi atau Asisten Pelu:</p>
          <div class="flex flex-wrap gap-2 pt-1">
            ${weakTopics.map(t => `<span class="px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-extrabold">${t}</span>`).join("")}
          </div>
        `}
      </div>

      <div class="flex flex-wrap justify-center gap-3">
        <button type="button" onclick="openModule('materi')" class="px-5 py-3 rounded-2xl bg-[#5B52E5] hover:bg-[#4B42D6] text-white font-bold text-sm shadow">
          Pelajari Materi →
        </button>
        <button type="button" onclick="renderPretestIntro()" class="px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-[#2E234E] font-bold text-sm">
          Ulangi Pretest
        </button>
      </div>
    </div>
  `;
}

/* -------------------------------------------------------------------
   6. MODUL 3: LATIHAN SOAL BERTINGKAT
-------------------------------------------------------------------- */
let currentLatihanLevel = "mudah";

const LATIHAN_BANK = {
  mudah: [
    {
      id: "m1",
      q: "Sebuah koin dilempar sekali. Tentukan peluang teoritik munculnya sisi Angka (tulis 0.5 atau 1/2).",
      hint: "Koin memiliki 2 sisi (Angka dan Gambar), sehingga n(S) = 2 dan n(Angka) = 1.",
      accepted: ["0.5", "0,5", "1/2"],
      exp: "$n(S) = 2$ dan $n(\\text{Angka}) = 1$, maka $P(\\text{Angka}) = \\frac{1}{2} = 0,5$."
    },
    {
      id: "m2",
      q: "Sebuah dadu 6 sisi dilempar sekali. Peluang muncul mata dadu bilangan ganjil adalah... (tulis 1/2)",
      hint: "Bilangan ganjil pada dadu adalah {1, 3, 5} (3 angka dari 6).",
      accepted: ["1/2", "3/6", "0.5", "0,5"],
      exp: "Kejadian ganjil $= \\{1, 3, 5\\}$ dengan $n(A) = 3$ dan $n(S) = 6$, sehingga $P(A) = \\frac{3}{6} = \\frac{1}{2}$."
    },
    {
      id: "m3",
      q: "Peluang besok hujan adalah $0,25$. Berapakah peluang besok <strong>tidak hujan</strong>? (tulis 0.75)",
      hint: "Gunakan rumus komplemen: 1 - 0,25.",
      accepted: ["0.75", "0,75", "3/4"],
      exp: "$P(\\text{Tidak Hujan}) = 1 - 0,25 = 0,75$."
    }
  ],
  sedang: [
    {
      id: "s1",
      q: "Dua koin dilempar bersamaan sekali. Peluang muncul paling sedikit satu sisi Gambar adalah... (tulis 3/4)",
      hint: "Ruang sampel 2 koin ada 4: {AA, AG, GA, GG}. Yang memuat minimal 1 Gambar ada 3.",
      accepted: ["3/4", "0.75", "0,75"],
      exp: "$S = \\{(A,A), (A,G), (G,A), (G,G)\\}$ ($n(S)=4$). Minimal $1$ Gambar ada $3$ kejadian, jadi $P = \\frac{3}{4}$."
    },
    {
      id: "s2",
      q: "Kotak berisi $4$ bola merah, $5$ biru, dan $3$ putih. Diambil $1$ bola acak. Peluang terambil bola <strong>bukan merah</strong> adalah... (tulis 2/3)",
      hint: "Total bola = 12. Bola bukan merah = 5 + 3 = 8 bola.",
      accepted: ["2/3", "8/12"],
      exp: "Bola bukan merah $= 5 + 3 = 8$ dari $12$ bola, sehingga $\\frac{8}{12} = \\frac{2}{3}$."
    },
    {
      id: "s3",
      q: "Paku payung dilempar $200$ kali, ujung ke atas muncul $130$ kali. Peluang empirik ujung ke <strong>bawah</strong> adalah... (tulis 0.35)",
      hint: "Frekuensi ke bawah = 200 - 130 = 70 kali, lalu bagi dengan 200.",
      accepted: ["0.35", "0,35", "70/200", "7/20"],
      exp: "Frekuensi ke bawah $= 200 - 130 = 70$, maka $f_r = \\frac{70}{200} = 0,35$."
    }
  ],
  sulit: [
    {
      id: "h1",
      q: "Dua dadu 6 sisi dilempar sekali. Peluang jumlah mata dadu <strong>lebih dari 9</strong> adalah... (tulis 1/6)",
      hint: "Jumlah > 9 berarti 10, 11, atau 12: (4,6),(5,5),(6,4),(5,6),(6,5),(6,6) -> ada 6 dari 36.",
      accepted: ["1/6", "6/36"],
      exp: "Ada $6$ pasangan berjumlah $>9$ dari $36$ titik sampel, jadi $\\frac{6}{36} = \\frac{1}{6}$."
    },
    {
      id: "h2",
      q: "Dari $52$ kartu bridge diambil $1$ kartu acak. Peluang terambil kartu <strong>bukan As</strong> adalah... (tulis 12/13)",
      hint: "Ada 4 kartu As dari 52 kartu, sehingga peluang As = 4/52 = 1/13. Kurangkan dari 1.",
      accepted: ["12/13", "48/52"],
      exp: "$P(\\text{Bukan As}) = 1 - \\frac{4}{52} = 1 - \\frac{1}{13} = \\frac{12}{13}$."
    },
    {
      id: "h3",
      q: "Satu huruf dipilih acak dari kata <strong>MATEMATIKA</strong>. Peluang terpilih huruf vokal adalah... (tulis 1/2)",
      hint: "Total huruf = 10. Huruf vokal (A, E, A, I, A) = 5 huruf.",
      accepted: ["1/2", "5/10", "0.5", "0,5"],
      exp: "Ada $5$ huruf vokal dari $10$ huruf pada kata MATEMATIKA, jadi $\\frac{5}{10} = \\frac{1}{2}$."
    }
  ]
};

function renderLatihanModule(container, lvl = "mudah") {
  currentLatihanLevel = lvl;
  const items = LATIHAN_BANK[lvl];

  container.innerHTML = `
    <div class="bg-white rounded-[28px] p-6 sm:p-9 shadow-login-card border border-pink-200 space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <span class="inline-block px-3 py-1 rounded-full bg-[#FCE7F3] text-[#9D174D] font-extrabold text-xs mb-1.5">
            LATIHAN BERTINGKAT • ${state.latihanSolved.length}/9 TERJAWAB BENAR
          </span>
          <h2 class="font-display font-black text-2xl text-[#2E234E]">Latihan Soal Peluang</h2>
        </div>

        <div class="flex gap-2 bg-[#F8F7FC] p-1.5 rounded-2xl border border-purple-100">
          ${["mudah", "sedang", "sulit"].map(l => `
            <button
              type="button"
              onclick="switchLatihanLevel('${l}')"
              class="px-4 py-2 rounded-xl text-xs font-extrabold capitalize transition ${
                l === lvl ? "bg-[#5B52E5] text-white shadow-sm" : "text-[#2E234E] hover:bg-purple-50"
              }"
            >
              ${l}
            </button>
          `).join("")}
        </div>
      </div>

      <div class="space-y-4">
        ${items.map((item, idx) => {
          const solved = state.latihanSolved.includes(item.id);
          return `
            <div class="p-5 sm:p-6 rounded-3xl bg-[#F8F7FC] border ${solved ? "border-emerald-300" : "border-purple-100"} space-y-3.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-extrabold uppercase text-[#5B52E5]">
                  Soal ${idx + 1} • Level ${lvl.toUpperCase()} (+10 ★)
                </span>
                ${solved ? `<span class="text-xs font-extrabold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">✓ Benar</span>` : ""}
              </div>

              <p class="font-bold text-sm sm:text-base text-[#2E234E] leading-relaxed">${item.q}</p>

              <div id="latHint-${item.id}" class="hidden p-3.5 rounded-2xl bg-[#FFFBEB] border border-amber-200 text-xs text-amber-950">
                <strong>🦉 Petunjuk Pelu:</strong> ${item.hint}
              </div>

              <div class="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  id="latInput-${item.id}"
                  placeholder="Ketik jawabanmu (contoh: 1/2 atau 0.5)..."
                  class="flex-1 px-4 py-3 rounded-2xl bg-white border border-slate-300 focus:border-[#5B52E5] outline-none text-sm font-bold text-[#2E234E]"
                />
                <div class="flex gap-2">
                  <button
                    type="button"
                    onclick="toggleLatHintBox('${item.id}')"
                    class="px-4 py-3 rounded-2xl bg-[#FEF3C7] hover:bg-amber-200 text-[#92400E] font-extrabold text-xs transition"
                  >
                    💡 Petunjuk
                  </button>
                  <button
                    type="button"
                    onclick="submitLatihanItem('${lvl}', ${idx})"
                    class="px-5 py-3 rounded-2xl bg-[#5B52E5] hover:bg-[#4B42D6] text-white font-bold text-xs shadow transition"
                  >
                    Cek Jawaban
                  </button>
                </div>
              </div>

              <div id="latSol-${item.id}" class="hidden p-4 rounded-2xl text-xs sm:text-sm leading-relaxed"></div>
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;
  renderMath(container);
}

function switchLatihanLevel(lvl) {
  audio.click();
  renderLatihanModule(document.getElementById("moduleContentContainer"), lvl);
}

function toggleLatHintBox(id) {
  audio.click();
  document.getElementById(`latHint-${id}`).classList.toggle("hidden");
}

function submitLatihanItem(lvl, idx) {
  const item = LATIHAN_BANK[lvl][idx];
  const raw = document.getElementById(`latInput-${item.id}`).value.trim().toLowerCase().replace(/\s+/g, "");
  const sol = document.getElementById(`latSol-${item.id}`);

  if (!raw) {
    showToast("Masukkan jawabanmu dulu ya!", "⚠️");
    return;
  }

  const isRight = item.accepted.includes(raw);
  sol.classList.remove("hidden");

  if (isRight) {
    audio.correct();
    let rewardText = "";
    if (!state.latihanSolved.includes(item.id)) {
      state.latihanSolved.push(item.id);
      addStars(10);
      rewardText = " (+10 ★)";
    }
    saveState();
    sol.className = "p-4 rounded-2xl text-xs sm:text-sm leading-relaxed bg-emerald-50 border border-emerald-300 text-emerald-950";
    sol.innerHTML = `<div class="font-extrabold text-emerald-800 mb-1">✅ Jawaban Benar${rewardText}!</div><div>${item.exp}</div>`;
  } else {
    audio.wrong();
    sol.className = "p-4 rounded-2xl text-xs sm:text-sm leading-relaxed bg-rose-50 border border-rose-300 text-rose-950";
    sol.innerHTML = `<div class="font-extrabold text-rose-800 mb-1">❌ Belum Tepat. Langkah Penyelesaian:</div><div>${item.exp}</div>`;
  }
  renderMath(sol);
}

/* -------------------------------------------------------------------
   7. MODUL 4: POSTTEST & SERTIFIKAT
-------------------------------------------------------------------- */
let posttestSession = { list: [], idx: 0, answers: [] };
const KKM_SCORE = 75;

function renderPosttestIntro(container = document.getElementById("moduleContentContainer")) {
  container.innerHTML = `
    <div class="bg-white rounded-[28px] p-7 sm:p-10 shadow-login-card border border-emerald-200 text-center max-w-2xl mx-auto space-y-5">
      <div class="w-16 h-16 mx-auto rounded-3xl bg-[#D1FAE5] flex items-center justify-center text-3xl shadow-sm">🏆</div>
      <span class="inline-block px-3.5 py-1 rounded-full bg-[#D1FAE5] text-[#065F46] font-extrabold text-xs">
        POSTTEST & SERTIFIKAT KELULUSAN
      </span>
      <h2 class="font-display font-black text-2xl sm:text-3xl text-[#2E234E]">Evaluasi Akhir Peluang</h2>
      <p class="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
        Kerjakan <strong>8 soal komprehensif</strong>. Skor minimal <strong>${KKM_SCORE}</strong> membuka <strong>Sertifikat Digital</strong> yang dapat dicetak atau disimpan sebagai PDF.
      </p>
      ${state.posttest.score !== null ? `
        <div class="inline-block px-4 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-emerald-900">
          Skor Posttest Terakhir: ${state.posttest.score}/100
        </div>
      ` : ""}
      <div class="pt-2">
        <button
          type="button"
          onclick="startPosttestQuiz()"
          class="px-7 py-3.5 rounded-2xl bg-[#5B52E5] hover:bg-[#4B42D6] text-white font-bold text-sm shadow-lg transition"
        >
          Mulai Posttest Sekarang →
        </button>
      </div>
    </div>
  `;
}

function startPosttestQuiz() {
  audio.click();
  const picked = [...QUESTION_BANK].sort(() => Math.random() - 0.5);
  posttestSession = {
    list: picked,
    idx: 0,
    answers: new Array(picked.length).fill(null)
  };
  renderPosttestQuestion();
}

function renderPosttestQuestion() {
  const container = document.getElementById("moduleContentContainer");
  const qObj = posttestSession.list[posttestSession.idx];
  const total = posttestSession.list.length;
  const letters = ["A", "B", "C", "D"];

  container.innerHTML = `
    <div class="bg-white rounded-[28px] p-6 sm:p-9 shadow-login-card border border-emerald-200 space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span class="inline-block px-3 py-1 rounded-full bg-[#D1FAE5] text-[#065F46] font-extrabold text-xs mb-1">
            POSTTEST • ${qObj.topic.toUpperCase()}
          </span>
          <h2 class="font-display font-black text-xl text-[#2E234E]">Soal ${posttestSession.idx + 1} dari ${total}</h2>
        </div>
        <span class="px-3.5 py-2 rounded-2xl bg-[#F8F7FC] border border-purple-100 font-bold text-xs text-[#5B52E5]">
          KKM: ${KKM_SCORE}
        </span>
      </div>

      <div class="p-5 sm:p-6 rounded-3xl bg-[#F8F7FC] border border-purple-100">
        <p class="font-bold text-base sm:text-lg text-[#2E234E] leading-relaxed">${qObj.q}</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        ${qObj.opts.map((opt, idx) => {
          const chosen = posttestSession.answers[posttestSession.idx] === idx;
          return `
            <button
              type="button"
              onclick="choosePosttestAns(${idx})"
              class="w-full text-left p-4 rounded-2xl border-2 transition flex items-center gap-3.5 ${
                chosen ? "border-[#5B52E5] bg-indigo-50/70" : "border-slate-200 hover:border-[#5B52E5] bg-white"
              }"
            >
              <span class="w-9 h-9 rounded-xl ${chosen ? "bg-[#5B52E5] text-white" : "bg-slate-100 text-[#2E234E]"} font-display font-extrabold text-sm flex items-center justify-center shrink-0">
                ${letters[idx]}
              </span>
              <span class="font-semibold text-sm sm:text-base text-[#2E234E]">${opt}</span>
            </button>
          `;
        }).join("")}
      </div>

      <div class="flex items-center justify-between pt-2">
        <button
          type="button"
          onclick="movePosttest(-1)"
          ${posttestSession.idx === 0 ? "disabled" : ""}
          class="px-4 py-2.5 rounded-2xl bg-slate-100 text-[#2E234E] font-bold text-xs sm:text-sm disabled:opacity-40"
        >
          ← Sebelumnya
        </button>
        ${posttestSession.idx < total - 1 ? `
          <button
            type="button"
            onclick="movePosttest(1)"
            class="px-5 py-2.5 rounded-2xl bg-[#5B52E5] hover:bg-[#4B42D6] text-white font-bold text-xs sm:text-sm shadow"
          >
            Berikutnya →
          </button>
        ` : `
          <button
            type="button"
            onclick="finishPosttestQuiz()"
            class="px-6 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow"
          >
            Kumpulkan Posttest ✓
          </button>
        `}
      </div>
    </div>
  `;
  renderMath(container);
}

function choosePosttestAns(idx) {
  audio.click();
  posttestSession.answers[posttestSession.idx] = idx;
  renderPosttestQuestion();
}

function movePosttest(delta) {
  audio.click();
  const next = posttestSession.idx + delta;
  if (next >= 0 && next < posttestSession.list.length) {
    posttestSession.idx = next;
    renderPosttestQuestion();
  }
}

function finishPosttestQuiz() {
  let correct = 0;
  posttestSession.list.forEach((qObj, i) => {
    if (posttestSession.answers[i] === qObj.ans) correct++;
  });

  const finalScore = Math.round((correct / posttestSession.list.length) * 100);
  state.posttest = { score: finalScore, correct, total: posttestSession.list.length };
  addStars(correct * 10);
  saveState();

  const preScore = state.pretest.score !== null ? state.pretest.score : 0;
  const diff = finalScore - preScore;
  const passed = finalScore >= KKM_SCORE;

  if (passed) {
    audio.correct();
    if (window.confetti) {
      confetti({ particleCount: 80, spread: 65, origin: { y: 0.65 } });
    }
  } else {
    audio.wrong();
  }

  const todayStr = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  const container = document.getElementById("moduleContentContainer");

  container.innerHTML = `
    <div class="bg-white rounded-[28px] p-6 sm:p-9 shadow-login-card border border-emerald-200 space-y-6">
      <div class="text-center space-y-1.5">
        <span class="inline-block px-3.5 py-1 rounded-full text-xs font-extrabold ${
          passed ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"
        }">
          ${passed ? `🎉 LULUS KKM (≥ ${KKM_SCORE})` : `BELUM MENCAPAI KKM (${KKM_SCORE})`}
        </span>
        <h2 class="font-display font-black text-2xl sm:text-3xl text-[#2E234E]">Skor Posttest: ${finalScore} / 100</h2>
        <p class="text-xs sm:text-sm text-slate-600">
          Benar <strong>${correct} dari ${posttestSession.list.length}</strong> soal (+${correct * 10} ★).
        </p>
      </div>

      <div class="p-5 rounded-3xl bg-[#F8F7FC] border border-purple-100 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="font-display font-extrabold text-sm sm:text-base text-[#2E234E]">Perbandingan Pretest vs. Posttest</h3>
          ${state.pretest.score !== null ? `
            <span class="px-3 py-1 rounded-full text-xs font-extrabold ${
              diff >= 0 ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
            }">
              ${diff >= 0 ? `+${diff} Poin` : `${diff} Poin`}
            </span>
          ` : ""}
        </div>
        <div>
          <div class="flex justify-between text-xs font-bold mb-1"><span>Pretest</span><span>${state.pretest.score !== null ? preScore : "-"}</span></div>
          <div class="h-3.5 bg-slate-200 rounded-full overflow-hidden"><div class="h-full bg-amber-400 rounded-full" style="width:${preScore}%"></div></div>
        </div>
        <div>
          <div class="flex justify-between text-xs font-bold mb-1"><span>Posttest</span><span>${finalScore}</span></div>
          <div class="h-3.5 bg-slate-200 rounded-full overflow-hidden"><div class="h-full bg-[#5B52E5] rounded-full" style="width:${finalScore}%"></div></div>
        </div>
      </div>

      ${passed ? `
        <div id="certificate-area" class="bg-gradient-to-br from-[#FFFBEB] via-white to-[#F8F7FC] border-4 border-double border-amber-400 rounded-3xl p-6 sm:p-8 text-center space-y-2">
          <div class="text-3xl">🏅</div>
          <p class="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#5B52E5]">Sertifikat Penyelesaian Modul</p>
          <h3 class="font-display font-black text-xl sm:text-2xl text-[#2E234E]">PELUANG MATEMATIKA (${state.student.level})</h3>
          <p class="text-xs text-slate-500 pt-1">Diberikan kepada:</p>
          <p class="font-display font-black text-2xl sm:text-3xl text-[#5B52E5] underline decoration-amber-400 underline-offset-4">${state.student.name}</p>
          <p class="text-sm font-bold text-[#2E234E]">Kelas ${state.student.className}</p>
          <p class="text-xs text-slate-600 max-w-md mx-auto pt-1 leading-relaxed">
            Telah menyelesaikan pembelajaran interaktif Peluangin! Lab dengan nilai Posttest <strong>${finalScore}/100</strong>.
          </p>
          <div class="pt-4 mt-3 border-t border-slate-200 flex justify-between text-[11px] font-semibold text-slate-500">
            <span>Tanggal: ${todayStr}</span>
            <span>Peluangin! Lab</span>
          </div>
        </div>
        <div class="flex flex-wrap justify-center gap-3 no-print">
          <button type="button" onclick="window.print()" class="px-5 py-2.5 rounded-2xl bg-[#5B52E5] hover:bg-[#4B42D6] text-white font-bold text-xs sm:text-sm shadow">
            🖨 Cetak / Simpan PDF Sertifikat
          </button>
          <button type="button" onclick="startPosttestQuiz()" class="px-5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-[#2E234E] font-bold text-xs sm:text-sm">
            Ulangi Posttest
          </button>
        </div>
      ` : `
        <div class="text-center space-y-3 no-print">
          <p class="text-xs sm:text-sm text-slate-600">Yuk ulangi materi atau latihan bersama Pelu, lalu coba Posttest lagi!</p>
          <div class="flex justify-center gap-3">
            <button type="button" onclick="openModule('asisten')" class="px-5 py-2.5 rounded-2xl bg-[#5B52E5] text-white font-bold text-xs sm:text-sm">Tanya Asisten Pelu</button>
            <button type="button" onclick="startPosttestQuiz()" class="px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-bold text-xs sm:text-sm">Coba Lagi</button>
          </div>
        </div>
      `}
    </div>
  `;
}

/* -------------------------------------------------------------------
   8. MODUL 5: SIMULASI PELUANG
-------------------------------------------------------------------- */
const peluanginSimState = {
  tab: "coin",
  coin: { total: 0, angka: 0, gambar: 0 },
  dice: { total: 0, counts: [0, 0, 0, 0, 0, 0] },
  marble: { total: 0, red: 0, blue: 0, green: 0 }
};

function renderSimulasiModule(container) {
  const { tab, coin, dice, marble } = peluanginSimState;
  const pctA = coin.total ? ((coin.angka / coin.total) * 100).toFixed(1) : "0.0";
  const pctG = coin.total ? ((coin.gambar / coin.total) * 100).toFixed(1) : "0.0";

  const diceEven = dice.counts[1] + dice.counts[3] + dice.counts[5];
  const pctEven = dice.total ? ((diceEven / dice.total) * 100).toFixed(1) : "0.0";

  const pctRed = marble.total ? ((marble.red / marble.total) * 100).toFixed(1) : "0.0";
  const pctBlue = marble.total ? ((marble.blue / marble.total) * 100).toFixed(1) : "0.0";
  const pctGreen = marble.total ? ((marble.green / marble.total) * 100).toFixed(1) : "0.0";

  container.innerHTML = `
    <div class="bg-white rounded-[28px] p-6 sm:p-9 shadow-login-card border border-pink-200 space-y-6">
      <div>
        <span class="inline-block px-3 py-1 rounded-full bg-[#FFEDD5] text-[#C2410C] font-extrabold text-xs mb-2">
          LABORATORIUM INTERAKTIF
        </span>
        <h2 class="font-display font-black text-2xl sm:text-3xl text-[#2E234E]">
          Simulasi Peluang Empirik vs. Teoritik
        </h2>
        <p class="text-xs sm:text-sm text-slate-600 mt-1">
          Lakukan percobaan berulang kali dan amati bagaimana <strong>Peluang Empirik</strong> mendekati <strong>Peluang Teoritik</strong> ($P(A) = \\frac{n(A)}{n(S)}$)!
        </p>
      </div>

      <div class="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#F8F7FC] border border-purple-100">
        <button type="button" onclick="setPeluanginSimTab('coin')" class="py-2.5 rounded-xl font-bold text-xs sm:text-sm transition ${tab === 'coin' ? 'bg-[#5B52E5] text-white shadow' : 'text-slate-600'}">
          🪙 Koin Seimbang
        </button>
        <button type="button" onclick="setPeluanginSimTab('dice')" class="py-2.5 rounded-xl font-bold text-xs sm:text-sm transition ${tab === 'dice' ? 'bg-[#5B52E5] text-white shadow' : 'text-slate-600'}">
          🎲 Dadu 6 Sisi
        </button>
        <button type="button" onclick="setPeluanginSimTab('marble')" class="py-2.5 rounded-xl font-bold text-xs sm:text-sm transition ${tab === 'marble' ? 'bg-[#5B52E5] text-white shadow' : 'text-slate-600'}">
          🔮 Kantong Kelereng
        </button>
      </div>

      <div class="${tab === 'coin' ? 'grid' : 'hidden'} grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div class="md:col-span-5 bg-[#FFFBEB] border border-amber-200 rounded-3xl p-6 text-center">
          <div id="simCoinCircle" class="w-28 h-28 mx-auto rounded-full bg-amber-400 border-4 border-amber-600 flex flex-col items-center justify-center shadow-md my-2">
            <span class="text-3xl">🪙</span>
            <span id="simCoinLabel" class="font-display font-black text-sm text-amber-950 mt-0.5">KOIN</span>
          </div>
          <p class="text-xs text-amber-900 font-semibold mt-2 mb-4">Total Lemparan: <strong>${coin.total}x</strong></p>
          <div class="flex flex-wrap gap-2 justify-center">
            <button type="button" onclick="peluanginFlipCoin(1)" class="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow">Lempar 1x</button>
            <button type="button" onclick="peluanginFlipCoin(10)" class="px-4 py-2.5 rounded-xl bg-[#5B52E5] hover:bg-[#4B42D6] text-white font-bold text-xs shadow">Lempar 10x</button>
            <button type="button" onclick="resetPeluanginSim('coin')" class="px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold text-xs">Reset</button>
          </div>
        </div>
        <div class="md:col-span-7 overflow-x-auto rounded-2xl border border-slate-200">
          <table class="w-full text-left text-xs sm:text-sm">
            <thead class="bg-[#F8F7FC] text-[#2E234E] font-bold">
              <tr><th class="p-3.5">Kejadian</th><th class="p-3.5 text-center">Muncul</th><th class="p-3.5 text-center">Empirik</th><th class="p-3.5 text-center">Teoritik</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-200">
              <tr><td class="p-3.5 font-bold">Sisi Angka (A)</td><td class="p-3.5 text-center">${coin.angka}</td><td class="p-3.5 text-center font-bold text-[#5B52E5]">${coin.angka}/${coin.total} (${pctA}%)</td><td class="p-3.5 text-center font-bold text-emerald-700">1/2 (50%)</td></tr>
              <tr><td class="p-3.5 font-bold">Sisi Gambar (G)</td><td class="p-3.5 text-center">${coin.gambar}</td><td class="p-3.5 text-center font-bold text-[#5B52E5]">${coin.gambar}/${coin.total} (${pctG}%)</td><td class="p-3.5 text-center font-bold text-emerald-700">1/2 (50%)</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="${tab === 'dice' ? 'grid' : 'hidden'} grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div class="md:col-span-5 bg-[#F8F7FC] border border-purple-200 rounded-3xl p-6 text-center">
          <div id="simDiceBox" class="w-24 h-24 mx-auto rounded-3xl bg-white border-4 border-[#5B52E5] flex items-center justify-center shadow-md my-2">
            <span id="simDiceFace" class="font-display font-black text-4xl text-[#5B52E5]">🎲</span>
          </div>
          <p class="text-xs text-[#2E234E] font-semibold mt-2 mb-4">Total Kocokan: <strong>${dice.total}x</strong></p>
          <div class="flex flex-wrap gap-2 justify-center">
            <button type="button" onclick="peluanginRollDice(1)" class="px-4 py-2.5 rounded-xl bg-[#5B52E5] hover:bg-[#4B42D6] text-white font-bold text-xs shadow">Kocok 1x</button>
            <button type="button" onclick="peluanginRollDice(12)" class="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow">Kocok 12x</button>
            <button type="button" onclick="resetPeluanginSim('dice')" class="px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold text-xs">Reset</button>
          </div>
        </div>
        <div class="md:col-span-7 space-y-3">
          <div class="grid grid-cols-6 gap-2 text-center">
            ${[1, 2, 3, 4, 5, 6].map(n => `
              <div class="p-2.5 rounded-2xl bg-[#F8F7FC] border border-purple-100">
                <div class="font-display font-black text-base text-[#5B52E5]">${n}</div>
                <div class="text-xs font-bold text-slate-800">${dice.counts[n - 1]}x</div>
              </div>
            `).join("")}
          </div>
          <div class="p-4 rounded-2xl bg-[#ECFDF5] border border-emerald-200 text-xs sm:text-sm flex flex-wrap justify-between gap-2">
            <span>Kejadian <strong>Mata Dadu Genap {2, 4, 6}</strong>:</span>
            <span>Empirik: <strong>${diceEven}/${dice.total} (${pctEven}%)</strong> • Teoritik: <strong>3/6 (50%)</strong></span>
          </div>
        </div>
      </div>

      <div class="${tab === 'marble' ? 'grid' : 'hidden'} grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div class="md:col-span-5 bg-[#FDF2F8] border border-pink-200 rounded-3xl p-6 text-center">
          <p class="text-xs font-bold text-pink-900 mb-3">Kantong: 5 Merah, 3 Biru, 2 Hijau</p>
          <div id="simMarbleBall" class="w-24 h-24 mx-auto rounded-full bg-pink-500 border-4 border-white shadow-md flex items-center justify-center text-white font-display font-extrabold text-sm">
            AMBIL
          </div>
          <p class="text-xs text-pink-900 font-semibold mt-3 mb-4">Total Pengambilan: <strong>${marble.total}x</strong></p>
          <div class="flex flex-wrap gap-2 justify-center">
            <button type="button" onclick="peluanginPickMarble(1)" class="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-bold text-xs shadow">Ambil 1x</button>
            <button type="button" onclick="peluanginPickMarble(10)" class="px-4 py-2.5 rounded-xl bg-[#5B52E5] hover:bg-[#4B42D6] text-white font-bold text-xs shadow">Ambil 10x</button>
            <button type="button" onclick="resetPeluanginSim('marble')" class="px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold text-xs">Reset</button>
          </div>
        </div>
        <div class="md:col-span-7 overflow-x-auto rounded-2xl border border-slate-200">
          <table class="w-full text-left text-xs sm:text-sm">
            <thead class="bg-[#F8F7FC] text-[#2E234E] font-bold">
              <tr><th class="p-3.5">Warna</th><th class="p-3.5 text-center">Terambil</th><th class="p-3.5 text-center">Empirik</th><th class="p-3.5 text-center">Teoritik</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-200">
              <tr><td class="p-3.5 font-bold text-rose-600">Merah (5)</td><td class="p-3.5 text-center">${marble.red}</td><td class="p-3.5 text-center font-bold text-[#5B52E5]">${pctRed}%</td><td class="p-3.5 text-center font-bold text-emerald-700">5/10 (50%)</td></tr>
              <tr><td class="p-3.5 font-bold text-sky-600">Biru (3)</td><td class="p-3.5 text-center">${marble.blue}</td><td class="p-3.5 text-center font-bold text-[#5B52E5]">${pctBlue}%</td><td class="p-3.5 text-center font-bold text-emerald-700">3/10 (30%)</td></tr>
              <tr><td class="p-3.5 font-bold text-emerald-600">Hijau (2)</td><td class="p-3.5 text-center">${marble.green}</td><td class="p-3.5 text-center font-bold text-[#5B52E5]">${pctGreen}%</td><td class="p-3.5 text-center font-bold text-emerald-700">2/10 (20%)</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
  renderMath(container);
}

function setPeluanginSimTab(t) {
  audio.click();
  peluanginSimState.tab = t;
  renderSimulasiModule(document.getElementById("moduleContentContainer"));
}

function peluanginFlipCoin(times) {
  audio.roll();
  let last = "ANGKA";
  for (let i = 0; i < times; i++) {
    peluanginSimState.coin.total++;
    if (Math.random() < 0.5) {
      peluanginSimState.coin.angka++;
      last = "ANGKA";
    } else {
      peluanginSimState.coin.gambar++;
      last = "GAMBAR";
    }
  }
  addStars(1);
  renderSimulasiModule(document.getElementById("moduleContentContainer"));
  const el = document.getElementById("simCoinCircle");
  const lbl = document.getElementById("simCoinLabel");
  if (el && lbl) {
    lbl.textContent = last;
    el.classList.remove("animate-coin");
    void el.offsetWidth;
    el.classList.add("animate-coin");
  }
}

function peluanginRollDice(times) {
  audio.roll();
  let last = 1;
  for (let i = 0; i < times; i++) {
    const r = Math.floor(Math.random() * 6) + 1;
    peluanginSimState.dice.total++;
    peluanginSimState.dice.counts[r - 1]++;
    last = r;
  }
  addStars(1);
  renderSimulasiModule(document.getElementById("moduleContentContainer"));
  const box = document.getElementById("simDiceBox");
  const face = document.getElementById("simDiceFace");
  if (box && face) {
    face.textContent = last;
    box.classList.remove("animate-dice");
    void box.offsetWidth;
    box.classList.add("animate-dice");
  }
}

function peluanginPickMarble(times) {
  audio.roll();
  let last = "MERAH";
  for (let i = 0; i < times; i++) {
    const r = Math.floor(Math.random() * 10);
    peluanginSimState.marble.total++;
    if (r < 5) {
      peluanginSimState.marble.red++;
      last = "MERAH";
    } else if (r < 8) {
      peluanginSimState.marble.blue++;
      last = "BIRU";
    } else {
      peluanginSimState.marble.green++;
      last = "HIJAU";
    }
  }
  addStars(1);
  renderSimulasiModule(document.getElementById("moduleContentContainer"));
  const ball = document.getElementById("simMarbleBall");
  if (ball) {
    ball.textContent = last;
    ball.className = `w-24 h-24 mx-auto rounded-full border-4 border-white shadow-md flex items-center justify-center text-white font-display font-extrabold text-sm ${
      last === "MERAH" ? "bg-rose-500" : last === "BIRU" ? "bg-sky-500" : "bg-emerald-500"
    }`;
  }
}

function resetPeluanginSim(type) {
  audio.click();
  if (type === "coin") peluanginSimState.coin = { total: 0, angka: 0, gambar: 0 };
  if (type === "dice") peluanginSimState.dice = { total: 0, counts: [0, 0, 0, 0, 0, 0] };
  if (type === "marble") peluanginSimState.marble = { total: 0, red: 0, blue: 0, green: 0 };
  renderSimulasiModule(document.getElementById("moduleContentContainer"));
}

/* -------------------------------------------------------------------
   9. MODUL 6: EVALUASI
-------------------------------------------------------------------- */
function renderEvaluasiModule(container) {
  const preVal = state.pretest.score !== null ? state.pretest.score : 0;
  const postVal = state.posttest.score !== null ? state.posttest.score : 0;
  const latPct = Math.round((state.latihanSolved.length / 9) * 100);
  const materiPct = Math.round((state.materiChecks.filter(Boolean).length / 4) * 100);
  const diff = postVal - preVal;

  container.innerHTML = `
    <div class="bg-white rounded-[28px] p-6 sm:p-9 shadow-login-card border border-purple-200 space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <span class="inline-block px-3 py-1 rounded-full bg-[#E0F2FE] text-[#0284C7] font-extrabold text-xs mb-1.5">
            REKAP EVALUASI SISWA
          </span>
          <h2 class="font-display font-black text-2xl sm:text-3xl text-[#2E234E]">
            ${state.student.name} • ${state.student.level} (${state.student.className})
          </h2>
        </div>
        <div class="flex items-center gap-2">
          <span class="px-3.5 py-2 rounded-2xl bg-amber-50 border border-amber-200 font-display font-extrabold text-xs sm:text-sm text-amber-900">
            🪙 ${state.coins} Koin
          </span>
          <span class="px-3.5 py-2 rounded-2xl bg-amber-100 border border-amber-200 font-display font-extrabold text-xs sm:text-sm text-amber-900">
            ${state.stars} ★
          </span>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="p-5 rounded-3xl bg-[#FEF3C7]/80 border border-amber-200 text-center">
          <div class="text-xs font-extrabold uppercase text-amber-950 mb-1">Pretest</div>
          <div class="font-display font-black text-4xl text-[#2E234E]">${state.pretest.score !== null ? state.pretest.score : "-"}</div>
          <div class="text-xs text-slate-600 mt-1">${state.pretest.score !== null ? `${state.pretest.correct}/${state.pretest.total} Benar` : "Belum dikerjakan"}</div>
        </div>
        <div class="p-5 rounded-3xl bg-[#FCE7F3]/80 border border-pink-200 text-center">
          <div class="text-xs font-extrabold uppercase text-pink-950 mb-1">Latihan Tuntas</div>
          <div class="font-display font-black text-4xl text-[#2E234E]">${state.latihanSolved.length}/9</div>
          <div class="text-xs text-slate-600 mt-1">${latPct}% Soal Latihan Benar</div>
        </div>
        <div class="p-5 rounded-3xl bg-[#D1FAE5]/80 border border-emerald-200 text-center">
          <div class="text-xs font-extrabold uppercase text-emerald-950 mb-1">Posttest</div>
          <div class="font-display font-black text-4xl text-[#2E234E]">${state.posttest.score !== null ? state.posttest.score : "-"}</div>
          <div class="text-xs text-slate-600 mt-1">${state.posttest.score !== null ? `${state.posttest.correct}/${state.posttest.total} Benar` : "Belum dikerjakan"}</div>
        </div>
      </div>

      <div class="p-5 sm:p-6 rounded-3xl bg-[#F8F7FC] border border-purple-100 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="font-display font-extrabold text-base text-[#2E234E]">Grafik Kemajuan Belajar</h3>
          ${state.pretest.score !== null && state.posttest.score !== null ? `
            <span class="px-3 py-1 rounded-full text-xs font-extrabold ${diff >= 0 ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}">
              Perubahan Posttest vs Pretest: ${diff >= 0 ? `+${diff}` : diff} Poin
            </span>
          ` : ""}
        </div>

        <div class="space-y-3">
          <div>
            <div class="flex justify-between text-xs font-bold mb-1"><span>Mini-Cek Materi</span><span>${materiPct}%</span></div>
            <div class="h-3.5 bg-slate-200 rounded-full overflow-hidden"><div class="h-full bg-[#C5A8F5] rounded-full" style="width:${materiPct}%"></div></div>
          </div>
          <div>
            <div class="flex justify-between text-xs font-bold mb-1"><span>Pretest</span><span>${preVal} / 100</span></div>
            <div class="h-3.5 bg-slate-200 rounded-full overflow-hidden"><div class="h-full bg-amber-400 rounded-full" style="width:${preVal}%"></div></div>
          </div>
          <div>
            <div class="flex justify-between text-xs font-bold mb-1"><span>Latihan</span><span>${latPct}%</span></div>
            <div class="h-3.5 bg-slate-200 rounded-full overflow-hidden"><div class="h-full bg-pink-400 rounded-full" style="width:${latPct}%"></div></div>
          </div>
          <div>
            <div class="flex justify-between text-xs font-bold mb-1"><span>Posttest</span><span>${postVal} / 100</span></div>
            <div class="h-3.5 bg-slate-200 rounded-full overflow-hidden"><div class="h-full bg-emerald-500 rounded-full" style="width:${postVal}%"></div></div>
          </div>
        </div>
      </div>

      ${state.posttest.score !== null && state.posttest.score >= KKM_SCORE ? `
        <div class="text-center">
          <button type="button" onclick="openModule('posttest')" class="px-6 py-3 rounded-2xl bg-[#5B52E5] hover:bg-[#4B42D6] text-white font-bold text-sm shadow">
            🏅 Buka & Cetak Sertifikat Kelulusan →
          </button>
        </div>
      ` : ""}
    </div>
  `;
}

/* -------------------------------------------------------------------
   10. MODUL 7: GAME DETEKTIF PELUANG
-------------------------------------------------------------------- */
const DETECTIVE_MISSIONS = [
  {
    story: "Misi 1: Detektif Kotak Permata! Kamu harus mendapatkan <strong>Permata Biru</strong> untuk membuka gerbang pertama. Kotak mana yang memberikan peluang terbesar?",
    choices: [
      { title: "Kotak A", desc: "Isi: 3 Biru, 7 Merah", probText: "P = 3/10 (30%)", icon: "fa-box-open" },
      { title: "Kotak B", desc: "Isi: 4 Biru, 4 Merah", probText: "P = 4/8 (50%)", icon: "fa-box-open" },
      { title: "Kotak C", desc: "Isi: 2 Biru, 6 Merah", probText: "P = 2/8 (25%)", icon: "fa-box-open" }
    ],
    bestIndex: 1,
    explanation: "Kotak B memiliki peluang $4/8 = 50\\%$, lebih besar dari Kotak A ($30\\%$) dan Kotak C ($25\\%$)!"
  },
  {
    story: "Misi 2: Tantangan Lempar Dadu! Pilih target kejadian pada pelemparan <strong>1 buah dadu bermata 6</strong> yang memiliki peluang teoritik paling tinggi!",
    choices: [
      { title: "Target Alpha", desc: "Muncul mata dadu 6", probText: "P = 1/6 (16,7%)", icon: "fa-dice-six" },
      { title: "Target Beta", desc: "Muncul mata dadu prima", probText: "P = 3/6 (50%)", icon: "fa-dice-three" },
      { title: "Target Gamma", desc: "Muncul mata dadu > 2", probText: "P = 4/6 (66,7%)", icon: "fa-dice-five" }
    ],
    bestIndex: 2,
    explanation: "Mata dadu lebih dari 2 adalah $\\{3, 4, 5, 6\\}$, sehingga peluangnya $4/6 = 66,7\\%$!"
  },
  {
    story: "Misi 3: Perisai Komplemen! Radar menunjukkan 3 rute perjalanan dengan peluang hambatan badai berbeda. Pilih rute dengan <strong>peluang AMAN (tidak badai) tertinggi</strong>!",
    choices: [
      { title: "Rute Utara", desc: "Peluang badai = 0,45", probText: "P(Aman) = 0,55", icon: "fa-compass" },
      { title: "Rute Timur", desc: "Peluang badai = 0,15", probText: "P(Aman) = 0,85", icon: "fa-compass" },
      { title: "Rute Selatan", desc: "Peluang badai = 0,60", probText: "P(Aman) = 0,40", icon: "fa-compass" }
    ],
    bestIndex: 1,
    explanation: "Dengan prinsip komplemen $P(\\text{Aman}) = 1 - 0,15 = 0,85$ ($85\\%$), Rute Timur adalah pilihan paling aman!"
  },
  {
    story: "Misi 4: Kombinasi 2 Dadu! Kamu melemparkan 2 dadu sekaligus. Manakah jumlah mata dadu yang paling berpeluang muncul?",
    choices: [
      { title: "Jumlah = 2", desc: "Hanya pasangan (1,1)", probText: "P = 1/36", icon: "fa-dice" },
      { title: "Jumlah = 7", desc: "6 pasangan kombinasi", probText: "P = 6/36", icon: "fa-dice" },
      { title: "Jumlah = 11", desc: "Pasangan (5,6) & (6,5)", probText: "P = 2/36", icon: "fa-dice" }
    ],
    bestIndex: 1,
    explanation: "Jumlah 7 merupakan puncak distribusi 2 dadu dengan 6 titik sampel ($6/36 = 1/6$)!"
  },
  {
    story: "Misi 5 (Final): Kartu Kunci Brankas! Dari 1 set kartu bridge (52 kartu), pilihan mana yang memiliki peluang terambil paling besar?",
    choices: [
      { title: "Kartu Merah", desc: "Hati & Wajik (26 kartu)", probText: "P = 26/52 (50%)", icon: "fa-heart" },
      { title: "Kartu King", desc: "4 Kartu King", probText: "P = 4/52 (7,7%)", icon: "fa-crown" },
      { title: "Kartu Sekop", desc: "13 Kartu Sekop", probText: "P = 13/52 (25%)", icon: "fa-spade" }
    ],
    bestIndex: 0,
    explanation: "Setengah dari kartu bridge berwarna merah ($26/52 = 50\\%$), jauh lebih besar daripada kartu sekop atau King!"
  }
];

let detectiveGameState = {
  round: 0,
  maxRounds: DETECTIVE_MISSIONS.length,
  lives: 3,
  stars: 0,
  locked: false
};

function renderGameIntro(container = document.getElementById("moduleContentContainer")) {
  container.innerHTML = `
    <div class="bg-white rounded-[28px] p-7 sm:p-10 shadow-login-card border border-purple-200 text-center max-w-2xl mx-auto space-y-5">
      <div class="w-16 h-16 rounded-3xl bg-purple-100 text-purple-600 flex items-center justify-center text-3xl mx-auto">
        <i class="fa-solid fa-gamepad"></i>
      </div>
      <span class="inline-block px-3.5 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] font-extrabold text-xs">
        GAME EDUKASI • MISI PELUANG
      </span>
      <h2 class="font-display font-black text-2xl sm:text-3xl text-[#2E234E]">Game: Detektif Peluang</h2>
      <p class="text-slate-600 text-sm max-w-md mx-auto leading-relaxed">
        Gunakan insting dan perhitungan peluang teoritik serta komplemen untuk memilih opsi berpeluang tertinggi dalam 5 misi!
      </p>
      <div class="inline-flex items-center gap-2 bg-purple-50 text-purple-800 border border-purple-200 px-4 py-2 rounded-full text-xs font-bold">
        <i class="fa-solid fa-star text-amber-400"></i> Rekor Tertinggi Kamu: ${state.game.highStars || 0} Poin Bintang
      </div>
      <div class="pt-2">
        <button
          type="button"
          onclick="startDetectiveGame()"
          class="px-8 py-3.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-2xl shadow-lg shadow-purple-100 transition inline-flex items-center gap-2 text-sm"
        >
          <span>Mulai Misi Detektif</span>
          <i class="fa-solid fa-gamepad"></i>
        </button>
      </div>
    </div>
  `;
}

function startDetectiveGame() {
  audio.click();
  detectiveGameState = {
    round: 0,
    maxRounds: DETECTIVE_MISSIONS.length,
    lives: 3,
    stars: 0,
    locked: false
  };
  renderDetectiveRound();
}

function renderDetectiveRound() {
  const container = document.getElementById("moduleContentContainer");

  if (detectiveGameState.lives <= 0 || detectiveGameState.round >= detectiveGameState.maxRounds) {
    if (detectiveGameState.stars > (state.game.highStars || 0)) {
      state.game.highStars = detectiveGameState.stars;
      saveState();
    }
    const wonAll = detectiveGameState.lives > 0 && detectiveGameState.round >= detectiveGameState.maxRounds;
    container.innerHTML = `
      <div class="bg-white rounded-[28px] p-7 sm:p-10 shadow-login-card border border-purple-200 text-center max-w-xl mx-auto space-y-5">
        <div class="text-5xl">${wonAll ? "🏆" : "💥"}</div>
        <h2 class="font-display font-black text-2xl sm:text-3xl text-[#2E234E]">
          ${wonAll ? "Misi Detektif Selesai!" : "Energi Habis!"}
        </h2>
        <p class="text-sm text-slate-600">Total Skor Bintang yang kamu kumpulkan pada sesi ini:</p>
        <div class="font-display font-black text-4xl text-amber-500">
          <i class="fa-solid fa-star mr-1"></i> ${detectiveGameState.stars} Poin Bintang
        </div>
        <div class="inline-block bg-amber-50 border border-amber-200 text-amber-900 text-xs font-extrabold px-4 py-1.5 rounded-full">
          Rekor Terbaik: ${state.game.highStars} Poin Bintang • Total Bintang Akun: ${state.stars} ★
        </div>
        <div class="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onclick="startDetectiveGame()"
            class="px-7 py-3 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-2xl text-sm shadow transition"
          >
            Main Lagi
          </button>
          <button
            type="button"
            onclick="backToMenu()"
            class="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-[#2E234E] font-bold rounded-2xl text-sm transition"
          >
            Menu Utama
          </button>
        </div>
      </div>
    `;
    return;
  }

  const ch = DETECTIVE_MISSIONS[detectiveGameState.round];
  const hearts = Array.from({ length: 3 }, (_, i) =>
    `<i class="fa-solid fa-heart ${i < detectiveGameState.lives ? "text-rose-500" : "text-slate-200"}"></i>`
  ).join(" ");

  container.innerHTML = `
    <div class="bg-white rounded-[28px] p-6 sm:p-9 shadow-login-card border border-purple-200 space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <span class="text-xs font-extrabold bg-purple-100 text-purple-700 px-3 py-1.5 rounded-full">
          Ronde ${detectiveGameState.round + 1} / ${detectiveGameState.maxRounds}
        </span>
        <div class="flex items-center gap-4 text-sm font-extrabold">
          <span class="text-amber-500"><i class="fa-solid fa-star mr-1"></i> ${detectiveGameState.stars}</span>
          <span>${hearts}</span>
        </div>
      </div>

      <div class="bg-slate-900 text-white p-5 rounded-2xl text-sm sm:text-base leading-relaxed">
        ${ch.story}
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        ${ch.choices.map((c, idx) => `
          <button
            type="button"
            onclick="pickDetectiveChoice(${idx})"
            id="detective-card-${idx}"
            class="text-left p-5 rounded-2xl border-2 border-slate-200 hover:border-purple-500 bg-white hover:bg-purple-50/40 transition flex flex-col justify-between"
          >
            <div>
              <div class="w-11 h-11 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center text-lg mb-3">
                <i class="fa-solid ${c.icon}"></i>
              </div>
              <h3 class="font-display font-extrabold text-slate-800 text-base">${c.title}</h3>
              <p class="text-xs text-slate-600 mt-1">${c.desc}</p>
            </div>
            <div id="detective-reveal-${idx}" class="hidden mt-4 pt-3 border-t border-slate-100 text-xs font-mono font-bold text-indigo-600">
              ${c.probText}
            </div>
          </button>
        `).join("")}
      </div>

      <div id="detective-round-feedback" class="hidden rounded-2xl p-4 text-xs sm:text-sm"></div>
    </div>
  `;
  renderMath(container);
}

function pickDetectiveChoice(idx) {
  if (detectiveGameState.locked) return;
  detectiveGameState.locked = true;

  const ch = DETECTIVE_MISSIONS[detectiveGameState.round];
  const isBest = idx === ch.bestIndex;

  ch.choices.forEach((_, i) => {
    const rev = document.getElementById(`detective-reveal-${i}`);
    const card = document.getElementById(`detective-card-${i}`);
    if (rev) rev.classList.remove("hidden");
    if (card) {
      card.disabled = true;
      if (i === ch.bestIndex) {
        card.classList.add("border-emerald-500", "bg-emerald-50/60");
      } else if (i === idx) {
        card.classList.add("border-rose-500", "bg-rose-50/60");
      }
    }
  });

  const fb = document.getElementById("detective-round-feedback");
  fb.classList.remove("hidden");

  if (isBest) {
    audio.correct();
    detectiveGameState.stars += 200;
    if (detectiveGameState.stars > (state.game.highStars || 0)) {
      state.game.highStars = detectiveGameState.stars;
    }
    addStars(200);
    fb.className = "rounded-2xl p-4 text-xs sm:text-sm bg-emerald-50 border border-emerald-200 text-emerald-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3";
    fb.innerHTML = `
      <div><strong>Brilian (+200 Bintang)!</strong> ${ch.explanation}</div>
      <button type="button" onclick="nextDetectiveRound()" class="shrink-0 px-5 py-2.5 bg-emerald-600 text-white font-bold rounded-xl text-xs">Lanjut Ronde →</button>
    `;
  } else {
    audio.wrong();
    detectiveGameState.lives--;
    fb.className = "rounded-2xl p-4 text-xs sm:text-sm bg-rose-50 border border-rose-200 text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3";
    fb.innerHTML = `
      <div><strong>Kurang Tepat (-1 Energi)!</strong> ${ch.explanation}</div>
      <button type="button" onclick="nextDetectiveRound()" class="shrink-0 px-5 py-2.5 bg-slate-800 text-white font-bold rounded-xl text-xs">Lanjut →</button>
    `;
  }
  renderMath(fb);
}

function nextDetectiveRound() {
  audio.click();
  detectiveGameState.round++;
  detectiveGameState.locked = false;
  renderDetectiveRound();
}

/* -------------------------------------------------------------------
   11. INISIALISASI
-------------------------------------------------------------------- */
window.addEventListener("DOMContentLoaded", () => {
  loadState();
  syncHudBadges();

  if (state.student.name) {
    document.getElementById("inputNama").value = state.student.name;
  }
  if (state.student.level) {
    document.getElementById("inputJenjang").value = state.student.level;
  }
  if (state.student.className) {
    document.getElementById("inputKelas").value = state.student.className;
  }

  if (autoEnterFromLogin && state.student.name && state.student.className) {
    enterMainMenu();
  }
  renderMath();
});