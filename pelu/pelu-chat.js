let assistantState = {
  caseIdx: 0,
  stepIdx: 0,
  isTyping: false,
  messages: []
};

function ensureAssistantGreeting() {
  if (assistantState.messages.length === 0) {
    const nama = state.student.name || "Teman";
    assistantState.messages.push({
      role: "assistant",
      text: `Halo <strong>${nama}</strong>! Aku <strong>Pelu</strong>, asisten chatbotmu. Kamu boleh tanya apa saja—mulai dari soal peluang, rumus matematika, hingga pertanyaan umum sehari-hari!`,
      time: formatNowTime()
    });
  }
}

function renderAsistenModule(container) {
  ensureAssistantGreeting();
  const c = PELU_CASES[assistantState.caseIdx];
  const savedKey = getGeminiApiKey();

  container.innerHTML = `
    <div class="bg-white rounded-[28px] p-6 sm:p-9 shadow-login-card border border-purple-200 space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div class="flex items-center gap-4">
          <div class="w-14 h-14 rounded-full bg-[#EAE4FA] flex items-center justify-center text-2xl shrink-0">🦉</div>
          <div>
            <span class="inline-block px-3 py-0.5 rounded-full bg-[#F3E8FF] text-[#6B21A8] font-extrabold text-[11px] mb-1">
              CHATBOT PELU • TANYA APA SAJA
            </span>
            <h2 class="font-display font-black text-2xl text-[#2E234E]">Asisten Belajar Pelu</h2>
            <p class="text-xs sm:text-sm text-slate-600">Tanya jawab bebas untuk semua pertanyaanmu, plus panduan bertahap di bawah.</p>
          </div>
        </div>
        <button
          type="button"
          onclick="clearPeluChat()"
          class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#2E234E] font-bold text-xs transition"
        >
          🗑 Bersihkan Chat
        </button>
      </div>

      <div class="p-3.5 rounded-2xl bg-[#F8F7FC] border border-purple-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div class="text-xs text-slate-600">
          <strong class="text-[#2E234E]">🔑 Gemini API Key (Opsional):</strong> ${savedKey ? "Aktif di browser ini" : "Kosong (otomatis pakai mesin jawab lokal)"}
        </div>
        <div class="flex gap-2">
          <input
            id="peluApiKeyInput"
            type="password"
            value="${escapeHtmlText(savedKey)}"
            placeholder="Tempel API Key di sini..."
            class="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-mono text-slate-800 outline-none focus:border-[#5B52E5]"
          />
          <button
            type="button"
            onclick="saveGeminiApiKeyFromUI()"
            class="px-3.5 py-1.5 rounded-xl bg-[#5B52E5] hover:bg-[#4B42D6] text-white font-bold text-xs"
          >
            Simpan
          </button>
        </div>
      </div>

      <div class="rounded-3xl bg-[#FAF9FE] border border-purple-200/80 p-4 sm:p-5 space-y-4">
        <div class="flex flex-wrap gap-1.5">
          ${QUICK_CHAT_PROMPTS.map(q => `
            <button
              type="button"
              onclick="sendQuickPeluPrompt(${JSON.stringify(q)})"
              class="px-3 py-1.5 rounded-full bg-white hover:bg-[#F3E8FF] border border-purple-200 text-[11px] font-bold text-[#4C1D95] transition"
            >
              ${q}
            </button>
          `).join("")}
        </div>

        <div id="peluChatBox" class="max-h-[380px] overflow-y-auto space-y-3 pr-1">
          ${assistantState.messages.map(m => {
            const isUser = m.role === "user";
            return `
              <div class="flex ${isUser ? "justify-end" : "justify-start"} screen-enter">
                <div class="max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-sm ${
                  isUser
                    ? "bg-[#5B52E5] text-white rounded-br-sm"
                    : "bg-white text-[#2E234E] border border-purple-100 rounded-bl-sm"
                }">
                  <div class="font-semibold">${isUser ? escapeHtmlText(m.text) : m.text}</div>
                  <div class="text-[10px] mt-1 ${isUser ? "text-indigo-200" : "text-slate-400"} text-right">${m.time}</div>
                </div>
              </div>
            `;
          }).join("")}
          ${assistantState.isTyping ? `
            <div class="flex justify-start screen-enter">
              <div class="rounded-2xl rounded-bl-sm px-4 py-3 bg-white border border-purple-100 text-xs sm:text-sm text-slate-500 font-semibold">
                🦉 Pelu sedang mengetik jawaban...
              </div>
            </div>
          ` : ""}
        </div>

        <form onsubmit="handlePeluQuestion(event)" class="flex gap-2 pt-1">
          <input
            id="peluAskInput"
            type="text"
            ${assistantState.isTyping ? "disabled" : ""}
            placeholder="Ketik pertanyaan apa saja di sini..."
            class="flex-1 px-4 py-3 rounded-2xl bg-white border border-purple-200 focus:border-[#5B52E5] outline-none text-xs sm:text-sm font-medium text-[#2E234E]"
          />
          <button
            type="submit"
            id="peluAskBtn"
            ${assistantState.isTyping ? "disabled" : ""}
            class="px-5 py-3 rounded-2xl bg-[#5B52E5] hover:bg-[#4B42D6] disabled:opacity-50 text-white font-bold text-xs sm:text-sm shadow transition"
          >
            Kirim →
          </button>
        </form>
      </div>

      <div class="pt-2 border-t border-slate-100 space-y-4">
        <div class="flex items-center justify-between">
          <span class="text-xs font-extrabold uppercase text-[#6B21A8]">Latihan Langkah Bertahap Bersama Pelu</span>
          <span class="text-xs font-semibold text-slate-500">Langkah ${assistantState.stepIdx + 1} dari ${c.steps.length}</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          ${PELU_CASES.map((item, idx) => `
            <button
              type="button"
              onclick="pickAssistantCase(${idx})"
              class="p-3 rounded-2xl text-left text-xs font-extrabold border transition ${
                idx === assistantState.caseIdx
                  ? "bg-[#5B52E5] text-white border-[#5B52E5]"
                  : "bg-[#F8F7FC] text-[#2E234E] border-purple-100 hover:bg-purple-50"
              }"
            >
              ${item.title}
            </button>
          `).join("")}
        </div>

        <div class="p-5 rounded-3xl bg-[#F8F7FC] border border-purple-100">
          <div class="text-xs font-extrabold uppercase text-[#5B52E5] mb-1">${c.title}</div>
          <p class="font-bold text-sm sm:text-base text-[#2E234E]">${c.problem}</p>
        </div>

        <div class="space-y-3">
          ${c.steps.slice(0, assistantState.stepIdx + 1).map(st => `
            <div class="p-4 rounded-2xl bg-white border-2 border-purple-200 shadow-sm screen-enter">
              <div class="font-display font-extrabold text-xs sm:text-sm text-[#5B52E5] mb-1">${st.label}</div>
              <p class="text-xs sm:text-sm text-slate-700 leading-relaxed">${st.text}</p>
            </div>
          `).join("")}
        </div>

        <div class="flex justify-end">
          ${assistantState.stepIdx < c.steps.length - 1 ? `
            <button type="button" onclick="revealNextPeluStep()" class="px-5 py-2.5 rounded-2xl bg-[#5B52E5] hover:bg-[#4B42D6] text-white font-bold text-xs sm:text-sm shadow">
              Langkah Berikutnya →
            </button>
          ` : `
            <span class="px-4 py-2 rounded-2xl bg-emerald-100 text-emerald-800 font-bold text-xs">✅ Kasus Selesai</span>
          `}
        </div>
      </div>
    </div>
  `;

  renderMath(container);
  const chatBox = document.getElementById("peluChatBox");
  if (chatBox) chatBox.scrollTop = chatBox.scrollHeight;
}

function clearPeluChat() {
  audio.click();
  assistantState.messages = [];
  ensureAssistantGreeting();
  renderAsistenModule(document.getElementById("moduleContentContainer"));
  showToast("Riwayat obrolan dibersihkan", "🧹");
}

function sendQuickPeluPrompt(promptText) {
  audio.click();
  submitPeluMessage(promptText);
}

function pickAssistantCase(idx) {
  audio.click();
  assistantState.caseIdx = idx;
  assistantState.stepIdx = 0;
  renderAsistenModule(document.getElementById("moduleContentContainer"));
}

function revealNextPeluStep() {
  audio.click();
  const max = PELU_CASES[assistantState.caseIdx].steps.length - 1;
  if (assistantState.stepIdx < max) {
    assistantState.stepIdx++;
    if (assistantState.stepIdx === max) addStars(5);
  }
  renderAsistenModule(document.getElementById("moduleContentContainer"));
}


async function submitPeluMessage(promptText) {
  if (!promptText || assistantState.isTyping) return;

  // Ambil riwayat percakapan sebelum pertanyaan baru
  const history = assistantState.messages
    .slice(-8)
    .map(message => ({
      role: message.role === "user" ? "user" : "assistant",
      content: String(message.text)
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/g, " ")
        .slice(0, 2000)
    }));

  assistantState.messages.push({
    role: "user",
    text: promptText,
    time: formatNowTime()
  });

  assistantState.isTyping = true;

  renderAsistenModule(
    document.getElementById("moduleContentContainer")
  );

  try {
    const response = await fetch("/api/pelu-tutor", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        studentMessage: promptText,
        history: history,
        requestedHintTier: 1,
        topicContext:
          "Pembelajaran peluang SMP kelas 8. Nama siswa: " +
          (state.student.name || "Siswa") +
          ". Jenjang: " +
          (state.student.level || "Kelas 8 SMP") +
          ". Kelas: " +
          (state.student.className || "")
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Pelu gagal menjawab pertanyaan."
      );
    }

    if (!data.reply) {
      throw new Error("Jawaban Pelu kosong.");
    }

    assistantState.messages.push({
      role: "assistant",
      text: escapeHtmlText(data.reply).replace(/\n/g, "<br>"),
      time: formatNowTime()
    });

    addStars(2);

  } catch (error) {
    console.error("Pelu Error:", error);

    assistantState.messages.push({
      role: "assistant",
      text: escapeHtmlText(
        error.message ||
        "Maaf, Pelu sedang mengalami gangguan. Coba lagi ya!"
      ),
      time: formatNowTime()
    });

  } finally {
    assistantState.isTyping = false;

    renderAsistenModule(
      document.getElementById("moduleContentContainer")
    );
  }
}
 {
  if (!promptText || assistantState.isTyping) return;

  assistantState.messages.push({
    role: "user",
    text: promptText,
    time: formatNowTime()
  });
  assistantState.isTyping = true;
  renderAsistenModule(document.getElementById("moduleContentContainer"));

  const apiKey = getGeminiApiKey();
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const historyContents = assistantState.messages.slice(-8).map(m => ({
    role: m.role === "user" ? "user" : "model",
    parts: [{ text: m.text.replace(/<[^>]+>/g, "") }]
  }));

  const payload = {
    contents: historyContents,
    systemInstruction: {
      parts: [{
        text: `Kamu adalah Pelu, asisten chatbot yang ramah, jelas, dan membantu dalam bahasa Indonesia untuk pengguna bernama ${state.student.name || "Siswa"} (${state.student.level || "Kelas 8 SMP"} • ${state.student.className || ""}). Jawab semua pertanyaan pengguna dengan jelas, terstruktur, dan mudah dipahami—baik materi Peluang/Matematika maupun pertanyaan umum lainnya.`
      }]
    }
  };

  let replyHtml = "";
  try {
    if (!apiKey) throw new Error("No API key");
    const res = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    const aiText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    replyHtml = aiText
      ? aiText.replace(/\n/g, "<br>")
      : localPeluFallback(promptText, state.student);
  } catch (_) {
    replyHtml = localPeluFallback(promptText, state.student);
  }

  assistantState.isTyping = false;
  assistantState.messages.push({
    role: "assistant",
    text: replyHtml,
    time: formatNowTime()
  });
  addStars(2);
  renderAsistenModule(document.getElementById("moduleContentContainer"));
}

async function handlePeluQuestion(e) {
  e.preventDefault();
  const inp = document.getElementById("peluAskInput");
  if (!inp) return;
  const promptText = inp.value.trim();
  if (!promptText) return;
  audio.click();
  inp.value = "";
  await submitPeluMessage(promptText);
}
