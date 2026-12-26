/* =====================================================================
   Bilingual Voice Guidance (English / Tamil) + Web Audio Kiosk Feedback
   ===================================================================== */

(function (global) {
  "use strict";

  const PROMPTS = {
    welcome: {
      en: "Welcome to Kaveri Bank Challan Kiosk. Please scan your passbook barcode to begin.",
      ta: "வணக்கம்! காவேரி வங்கி சல்லான் இயந்திரத்திற்கு வரவேற்கிறோம். தொடங்க உங்கள் பாஸ்புக் பார்கோடை ஸ்கேன் செய்யவும்."
    },
    accountFetched: {
      en: (p) => `Account found for ${p.name}. Available balance is ${Math.round(p.balance)} rupees. Please select Deposit or Withdrawal.`,
      ta: (p) => `${p.name} அவர்களின் கணக்கு பெறப்பட்டது. கையிருப்பு ${Math.round(p.balance)} ரூபாய். வைப்பு அல்லது பணம் எடுத்தல் என்பதைத் தேர்ந்தெடுக்கவும்.`
    },
    invalidBarcode: {
      en: "Passbook barcode not found. Please scan again or check the barcode number.",
      ta: "இந்த பாஸ்புக் பார்கோடு காணப்படவில்லை. மீண்டும் ஸ்கேன் செய்யவும்."
    },
    selectDeposit: {
      en: "Deposit selected. Please enter the cash amount or count the notes below.",
      ta: "வைப்பு தேர்ந்தெடுக்கப்பட்டது. செலுத்த வேண்டிய தொகையை உள்ளிடவும்."
    },
    selectWithdrawal: {
      en: "Withdrawal selected. Please enter the amount you want to withdraw.",
      ta: "பணம் எடுத்தல் தேர்ந்தெடுக்கப்பட்டது. எடுக்க வேண்டிய தொகையை உள்ளிடவும்."
    },
    invalidAmount: {
      en: "Please enter a valid amount greater than zero.",
      ta: "தயவுசெய்து பூஜ்ஜியத்திற்கு மேல் சரியான தொகையை உள்ளிடவும்."
    },
    insufficientBalance: {
      en: (p) => `Insufficient balance. Your available balance is ${Math.round(p.balance)} rupees.`,
      ta: (p) => `போதுமான இருப்பு இல்லை. உங்கள் கையிருப்பு ${Math.round(p.balance)} ரூபாய் மட்டுமே.`
    },
    reviewReady: {
      en: (p) => `Your ${p.type === "DEPOSIT" ? "deposit" : "withdrawal"} challan for ${Math.round(p.amount)} rupees is auto-filled. Please review and press Print.`,
      ta: (p) => `${Math.round(p.amount)} ரூபாய்க்கான ${p.type === "DEPOSIT" ? "வைப்பு" : "பணம் எடுத்தல்"} சல்லான் தானாக நிரப்பப்பட்டுள்ளது. சரிபார்த்து பிரிண்ட் அழுத்தவும்.`
    },
    printing: {
      en: "Printing your bank challan on the thermal printer. Please collect your slip.",
      ta: "உங்கள் சல்லான் தெர்மல் பிரிண்டரில் அச்சிடப்படுகிறது. தயவுசெய்து ரசீதை பெற்றுக்கொள்ளவும்."
    },
    completed: {
      en: "Challan printed and saved successfully. Thank you for banking with us!",
      ta: "சல்லான் அச்சிடப்பட்டு சேமிக்கப்பட்டது. எங்களுடன் வங்கிச் சேவை செய்தமைக்கு நன்றி!"
    }
  };

  let enabled = true;
  let lang = "en";
  let lastKey = "welcome";
  let lastParams = {};
  let voices = [];
  let audioCtx = null;

  const ui = {
    banner: null,
    message: null,
    status: null,
    tag: null
  };

  function bindElements() {
    ui.banner = document.getElementById("voiceBanner");
    ui.message = document.getElementById("voiceMessage");
    ui.status = document.getElementById("voiceEngineStatus");
    ui.tag = document.getElementById("voiceLangTag");
  }

  function refreshVoices() {
    if (!("speechSynthesis" in window)) return;
    voices = window.speechSynthesis.getVoices() || [];
    updateStatusNote();
  }

  function findBestVoice(targetLang) {
    if (!voices.length) return null;
    if (targetLang === "ta") {
      return (
        voices.find((v) => /^ta[-_]?IN/i.test(v.lang)) ||
        voices.find((v) => /^ta/i.test(v.lang) || /tamil/i.test(v.name)) ||
        null
      );
    }
    return (
      voices.find((v) => /^en[-_]?IN/i.test(v.lang)) ||
      voices.find((v) => /^en/i.test(v.lang)) ||
      voices[0] ||
      null
    );
  }

  function updateStatusNote() {
    if (!ui.status) return;
    if (!("speechSynthesis" in window)) {
      ui.status.textContent = "Captions only (speech API unavailable)";
      return;
    }
    if (!enabled) {
      ui.status.textContent = lang === "ta" ? "ஒலி அமைதியாக உள்ளது" : "Audio muted (captions active)";
      return;
    }
    const v = findBestVoice(lang);
    if (lang === "ta" && !v) {
      ui.status.textContent = "Tamil voice pack not installed — showing live Tamil captions";
    } else if (v) {
      ui.status.textContent = `Voice: ${v.name}`;
    } else {
      ui.status.textContent = "";
    }
  }

  function resolveText(key, params) {
    const entry = PROMPTS[key];
    if (!entry) return String(key || "");
    const tpl = entry[lang] || entry.en;
    return typeof tpl === "function" ? tpl(params || {}) : tpl;
  }

  function speakText(text, speakLang) {
    if (!ui.message) bindElements();
    if (ui.message) ui.message.textContent = text;
    if (ui.tag) ui.tag.textContent = speakLang === "ta" ? "குரல் வழிகாட்டி" : "VOICE GUIDE";

    if (!enabled || !("speechSynthesis" in window)) {
      if (ui.banner) ui.banner.classList.remove("speaking");
      updateStatusNote();
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const v = findBestVoice(speakLang);
      // Avoid garbled English pronunciation of Tamil script if no Tamil voice exists
      if (speakLang === "ta" && !v) {
        updateStatusNote();
        if (ui.banner) ui.banner.classList.remove("speaking");
        return;
      }

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = v ? v.lang : speakLang === "ta" ? "ta-IN" : "en-IN";
      if (v) utter.voice = v;
      utter.rate = 0.96;
      utter.pitch = 1.0;

      utter.onstart = () => ui.banner && ui.banner.classList.add("speaking");
      utter.onend = () => ui.banner && ui.banner.classList.remove("speaking");
      utter.onerror = () => ui.banner && ui.banner.classList.remove("speaking");

      window.speechSynthesis.speak(utter);
      updateStatusNote();
    } catch {
      if (ui.banner) ui.banner.classList.remove("speaking");
    }
  }

  function say(key, params) {
    lastKey = key;
    lastParams = params || {};
    const txt = resolveText(key, lastParams);
    speakText(txt, lang);
  }

  function repeat() {
    say(lastKey, lastParams);
  }

  function setLanguage(newLang) {
    lang = newLang === "ta" ? "ta" : "en";
    updateStatusNote();
    repeat();
  }

  function setEnabled(isOn) {
    enabled = !!isOn;
    if (!enabled && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      if (ui.banner) ui.banner.classList.remove("speaking");
    }
    updateStatusNote();
    return enabled;
  }

  // Synthesized sound effects (no audio files needed)
  function ensureAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = "sine", gainVal = 0.08) {
    if (!enabled) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  function beepScan() {
    playTone(1760, 0.09, "square", 0.05);
  }

  function beepError() {
    playTone(260, 0.14, "sawtooth", 0.06);
    setTimeout(() => playTone(200, 0.18, "sawtooth", 0.06), 150);
  }

  function playPrintSound() {
    if (!enabled) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    // Soft mechanical thermal feed buzz
    const duration = 0.55;
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      const pulse = (i % 900) < 450 ? 1 : 0.25;
      data[i] = (Math.random() * 2 - 1) * 0.05 * env * pulse;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1100;
    noise.connect(filter);
    filter.connect(ctx.destination);
    noise.start();
  }

  function init() {
    bindElements();
    if ("speechSynthesis" in window) {
      refreshVoices();
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    } else {
      updateStatusNote();
    }
  }

  global.VoiceGuide = {
    init,
    say,
    repeat,
    setLanguage,
    setEnabled,
    isEnabled: () => enabled,
    beepScan,
    beepError,
    playPrintSound
  };
})(window);
