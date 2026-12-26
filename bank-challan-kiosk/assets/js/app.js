/* =====================================================================
   Bank Challan Filling Machine — Main Kiosk Controller
   ===================================================================== */

(function () {
  "use strict";

  const {
    BANK_INFO,
    DENOMINATIONS,
    I18N,
    loadAccounts,
    saveAccounts,
    resetAccounts,
    loadHistory,
    saveHistory,
    peekNextChallanNo,
    commitChallanNo,
    numberToWordsINR,
    formatINR,
    formatDateTime
  } = window.BankData;

  const state = {
    lang: "en",
    view: "kiosk",
    step: 1,
    accounts: loadAccounts(),
    history: loadHistory(),
    currentAccount: null,
    txnType: "DEPOSIT",
    amount: 0,
    phone: "",
    remarks: "",
    denoms: Object.fromEntries(DENOMINATIONS.map((n) => [n, 0])),
    previewMode: "thermal", // "thermal" | "slip"
    printMode: "thermal80", // "thermal80" | "thermal58" | "challan"
    maskAccount: false,
    activeTxSnapshot: null, // locked snapshot after printing
    cameraStream: null,
    cameraRaf: null
  };

  const el = (id) => document.getElementById(id);

  /* ===================== Initialization ===================== */
  function init() {
    el("hdrBankName").textContent = BANK_INFO.fullName;
    el("hdrBranchInfo").textContent = `${BANK_INFO.branch}  •  IFSC: ${BANK_INFO.ifsc}`;

    window.VoiceGuide.init();
    buildDenomInputs();
    bindNavigation();
    bindHeaderControls();
    bindStep1Scan();
    bindStep2Form();
    bindStep3Print();
    bindAccountsView();
    bindHistoryView();
    bindGlobalScannerWedge();

    updateClock();
    setInterval(updateClock, 1000);

    renderQuickPassbooks();
    renderAccountsGrid();
    renderHistory();
    renderPreviews();
    applyLanguage("en", false);

    // Prepare first voice prompt cleanly (browsers allow audio after first click)
    window.VoiceGuide.say("welcome");
    el("barcodeInput").focus();
  }

  function updateClock() {
    const now = new Date();
    el("liveClock").textContent = now.toLocaleTimeString("en-IN", {
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true
    });
  }

  /* ===================== I18N & Header ===================== */
  function applyLanguage(lang, speakAgain = true) {
    state.lang = lang === "ta" ? "ta" : "en";
    const dict = I18N[state.lang];
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      if (dict[key]) node.textContent = dict[key];
    });
    document.querySelectorAll(".lang-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === state.lang);
    });
    updateVoiceBtnLabel();
    if (speakAgain) {
      window.VoiceGuide.setLanguage(state.lang);
    }
  }

  function updateVoiceBtnLabel() {
    const on = window.VoiceGuide.isEnabled();
    el("voiceIcon").textContent = on ? "🔊" : "🔇";
    el("voiceToggleBtn").classList.toggle("muted", !on);
    el("voiceToggleBtn").setAttribute("aria-pressed", String(on));
    const lbl = el("voiceToggleBtn").querySelector(".btn-label");
    if (lbl) lbl.textContent = on ? I18N[state.lang].voiceOn : I18N[state.lang].voiceOff;
  }

  function bindHeaderControls() {
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => applyLanguage(btn.dataset.lang, true));
    });

    el("voiceToggleBtn").addEventListener("click", () => {
      const next = !window.VoiceGuide.isEnabled();
      window.VoiceGuide.setEnabled(next);
      updateVoiceBtnLabel();
      if (next) window.VoiceGuide.repeat();
    });

    el("repeatVoiceBtn").addEventListener("click", () => {
      window.VoiceGuide.repeat();
    });
  }

  /* ===================== Navigation & Steps ===================== */
  function switchView(viewName) {
    state.view = viewName;
    document.querySelectorAll(".nav-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.view === viewName);
    });
    document.querySelectorAll(".view-section").forEach((s) => {
      s.classList.toggle("active", s.id === `view-${viewName}`);
    });
    if (viewName !== "kiosk") stopCamera();
    if (viewName === "accounts") renderAccountsGrid();
    if (viewName === "history") renderHistory();
  }

  function bindNavigation() {
    document.querySelectorAll(".nav-tab").forEach((tab) => {
      tab.addEventListener("click", () => switchView(tab.dataset.view));
    });
    el("gotoAccountsBtn").addEventListener("click", () => switchView("accounts"));
  }

  function goToStep(stepNum) {
    state.step = stepNum;
    if (stepNum !== 1) stopCamera();

    document.querySelectorAll(".step-panel").forEach((p, idx) => {
      p.classList.toggle("active", idx + 1 === stepNum);
    });

    document.querySelectorAll("#stepper .step-item").forEach((li) => {
      const s = parseInt(li.dataset.step, 10);
      li.classList.toggle("active", s === stepNum);
      li.classList.toggle("completed", s < stepNum);
    });

    renderPreviews();
  }

  /* ===================== Step 1: Barcode Scanning ===================== */
  function bindStep1Scan() {
    el("barcodeForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const code = el("barcodeInput").value.trim().toUpperCase();
      if (!code) {
        showError("scanError", "Please scan or enter a passbook barcode ID.");
        return;
      }
      lookupBarcode(code);
    });

    el("startCameraBtn").addEventListener("click", startCamera);
    el("stopCameraBtn").addEventListener("click", stopCamera);
  }

  function bindGlobalScannerWedge() {
    let buffer = "";
    let lastTime = 0;

    document.addEventListener("keydown", (e) => {
      if (state.view !== "kiosk" || state.step !== 1) return;
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const now = Date.now();
      if (now - lastTime > 120) buffer = "";
      lastTime = now;

      if (e.key === "Enter" && buffer.length >= 4) {
        e.preventDefault();
        const code = buffer.trim().toUpperCase();
        buffer = "";
        el("barcodeInput").value = code;
        lookupBarcode(code);
      } else if (e.key.length === 1) {
        buffer += e.key;
      }
    });
  }

  function renderQuickPassbooks() {
    const host = el("quickPassbookList");
    host.innerHTML = "";
    state.accounts.forEach((acc) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pb-card";
      btn.innerHTML = `
        <div class="pb-card-top">
          <span class="pb-card-name">${escapeHtml(acc.holderName)}</span>
          <span class="pb-card-type">${escapeHtml(acc.accountType)}</span>
        </div>
        <div class="pb-card-meta">A/C ••••${escapeHtml(acc.accountNumber.slice(-4))} &nbsp;|&nbsp; ${formatINR(acc.balance)}</div>
        <div class="pb-barcode-strip">
          ${window.Barcode128.renderSvg(acc.barcodeId, { height: 34, quietZone: 8 })}
          <div class="pb-barcode-id">${escapeHtml(acc.barcodeId)}</div>
        </div>
      `;
      btn.addEventListener("click", () => {
        el("barcodeInput").value = acc.barcodeId;
        lookupBarcode(acc.barcodeId);
      });
      host.appendChild(btn);
    });
  }

  function lookupBarcode(rawCode) {
    hideError("scanError");
    const code = String(rawCode || "").trim().toUpperCase();
    el("fetchLoader").classList.remove("hidden");

    setTimeout(() => {
      el("fetchLoader").classList.add("hidden");
      const found = state.accounts.find(
        (a) => a.barcodeId.toUpperCase() === code || a.accountNumber === code
      );

      if (!found) {
        window.VoiceGuide.beepError();
        window.VoiceGuide.say("invalidBarcode");
        showError(
          "scanError",
          `Passbook barcode "${code}" was not found. Try PB100201–PB100204 or add it under Accounts & Barcodes.`
        );
        el("barcodeInput").select();
        return;
      }

      window.VoiceGuide.beepScan();
      selectAccount(found);
    }, 380);
  }

  function selectAccount(acc) {
    state.currentAccount = acc;
    state.activeTxSnapshot = null;
    state.txnType = "DEPOSIT";
    state.amount = 0;
    state.phone = acc.phone || "";
    state.remarks = "";
    resetDenominations();

    // Populate Step 2 UI
    const initials = acc.holderName
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0] || "")
      .join("")
      .toUpperCase();

    el("acctAvatar").textContent = initials || "AC";
    el("acctHolderName").textContent = acc.holderName;
    el("acctTypeBadge").textContent = acc.accountType;
    el("acctNumberDisplay").textContent = acc.accountNumber;
    el("acctIfscDisplay").textContent = acc.ifsc;
    el("acctBranchDisplay").textContent = acc.branch;
    el("acctBalanceDisplay").textContent = formatINR(acc.balance);

    el("amountInput").value = "";
    el("amountWordsLive").textContent = "Zero Rupees";
    el("depositorPhoneInput").value = state.phone;
    el("remarksInput").value = "";
    hideError("amountError");
    updateTxnTypeUI();

    el("completionCard").classList.add("hidden");
    el("challanStatusPill").textContent = "READY";
    el("challanStatusPill").className = "status-pill ready";

    goToStep(2);
    window.VoiceGuide.say("accountFetched", {
      name: acc.holderName,
      balance: acc.balance
    });
  }

  /* Camera Scanner (native BarcodeDetector API) */
  async function startCamera() {
    const note = el("cameraNote");
    note.textContent = "";

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      note.textContent = "Camera access is unavailable in this browser or context. Use USB scanner or click a sample passbook below.";
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false
      });
      state.cameraStream = stream;
      const video = el("cameraVideo");
      video.srcObject = stream;
      el("cameraStage").classList.remove("hidden");
      el("startCameraBtn").classList.add("hidden");
      el("stopCameraBtn").classList.remove("hidden");

      if (!("BarcodeDetector" in window)) {
        note.textContent = "Live camera preview started, but this browser doesn't support native BarcodeDetector. Use Chrome/Edge or a USB scanner / click a test card.";
        return;
      }

      const detector = new window.BarcodeDetector({
        formats: ["code_128", "code_39", "ean_13", "qr_code"]
      });

      const scanFrame = async () => {
        if (!state.cameraStream) return;
        try {
          const codes = await detector.detect(video);
          if (codes && codes.length) {
            const val = String(codes[0].rawValue || "").trim().toUpperCase();
            if (val) {
              stopCamera();
              el("barcodeInput").value = val;
              lookupBarcode(val);
              return;
            }
          }
        } catch {
          // ignore transient frame errors
        }
        state.cameraRaf = requestAnimationFrame(scanFrame);
      };
      state.cameraRaf = requestAnimationFrame(scanFrame);
    } catch (err) {
      note.textContent = "Could not open camera (" + err.message + "). You can still use a USB scanner or test cards below.";
    }
  }

  function stopCamera() {
    if (state.cameraRaf) {
      cancelAnimationFrame(state.cameraRaf);
      state.cameraRaf = null;
    }
    if (state.cameraStream) {
      state.cameraStream.getTracks().forEach((t) => t.stop());
      state.cameraStream = null;
    }
    el("cameraStage").classList.add("hidden");
    el("startCameraBtn").classList.remove("hidden");
    el("stopCameraBtn").classList.add("hidden");
  }

  /* ===================== Step 2: Type, Amount & Denominations ===================== */
  function buildDenomInputs() {
    const grid = el("denomGrid");
    grid.innerHTML = "";
    DENOMINATIONS.forEach((note) => {
      const row = document.createElement("div");
      row.className = "denom-item";
      row.innerHTML = `
        <span class="denom-note">₹${note}</span>
        <span>×</span>
        <input type="number" min="0" max="9999" value="0" data-note="${note}" aria-label="${note} rupee notes count" />
        <span class="denom-subval" id="dsub-${note}">₹0</span>
      `;
      const input = row.querySelector("input");
      input.addEventListener("input", () => {
        const count = Math.max(0, parseInt(input.value, 10) || 0);
        state.denoms[note] = count;
        el(`dsub-${note}`).textContent = "₹" + (note * count).toLocaleString("en-IN");
        syncAmountFromDenoms();
      });
      grid.appendChild(row);
    });
  }

  function resetDenominations() {
    DENOMINATIONS.forEach((n) => {
      state.denoms[n] = 0;
      const inp = document.querySelector(`input[data-note="${n}"]`);
      if (inp) inp.value = "0";
      const sub = el(`dsub-${n}`);
      if (sub) sub.textContent = "₹0";
    });
    el("denomTotalVal").textContent = "₹0";
  }

  function syncAmountFromDenoms() {
    let total = 0;
    DENOMINATIONS.forEach((n) => { total += n * (state.denoms[n] || 0); });
    el("denomTotalVal").textContent = "₹" + total.toLocaleString("en-IN");
    if (total > 0) {
      setAmount(total, false);
    }
  }

  function autoSplitDenoms(amount) {
    resetDenominations();
    let rem = Math.floor(Number(amount) || 0);
    DENOMINATIONS.forEach((n) => {
      const count = Math.floor(rem / n);
      rem %= n;
      state.denoms[n] = count;
      const inp = document.querySelector(`input[data-note="${n}"]`);
      if (inp) inp.value = String(count);
      const sub = el(`dsub-${n}`);
      if (sub) sub.textContent = "₹" + (n * count).toLocaleString("en-IN");
    });
    const total = DENOMINATIONS.reduce((s, n) => s + n * state.denoms[n], 0);
    el("denomTotalVal").textContent = "₹" + total.toLocaleString("en-IN");
    renderPreviews();
  }

  function setAmount(val, updateDenomNote = true) {
    const num = Math.max(0, Math.floor(Number(val) || 0));
    state.amount = num;
    el("amountInput").value = num > 0 ? String(num) : "";
    el("amountWordsLive").textContent = numberToWordsINR(num);
    hideError("amountError");
    if (updateDenomNote) {
      // leave user's manual denoms untouched unless they click auto-split
    }
    renderPreviews();
  }

  function updateTxnTypeUI() {
    el("btnSelectDeposit").classList.toggle("selected", state.txnType === "DEPOSIT");
    el("btnSelectWithdrawal").classList.toggle("selected", state.txnType === "WITHDRAWAL");
  }

  function bindStep2Form() {
    el("btnSelectDeposit").addEventListener("click", () => {
      state.txnType = "DEPOSIT";
      updateTxnTypeUI();
      hideError("amountError");
      window.VoiceGuide.say("selectDeposit");
      renderPreviews();
    });

    el("btnSelectWithdrawal").addEventListener("click", () => {
      state.txnType = "WITHDRAWAL";
      updateTxnTypeUI();
      hideError("amountError");
      window.VoiceGuide.say("selectWithdrawal");
      renderPreviews();
    });

    el("changeAccountBtn").addEventListener("click", () => goToStep(1));
    el("backToStep1Btn").addEventListener("click", () => goToStep(1));

    el("amountInput").addEventListener("input", (e) => {
      const num = Math.max(0, Math.floor(Number(e.target.value) || 0));
      state.amount = num;
      el("amountWordsLive").textContent = numberToWordsINR(num);
      hideError("amountError");
      renderPreviews();
    });

    el("depositorPhoneInput").addEventListener("input", (e) => {
      state.phone = e.target.value.replace(/\D/g, "").slice(0, 10);
      e.target.value = state.phone;
      renderPreviews();
    });

    el("remarksInput").addEventListener("input", (e) => {
      state.remarks = e.target.value;
      renderPreviews();
    });

    document.querySelectorAll(".chip[data-quick]").forEach((chip) => {
      chip.addEventListener("click", () => {
        setAmount(parseInt(chip.dataset.quick, 10));
      });
    });

    document.querySelectorAll(".key-btn").forEach((keyBtn) => {
      keyBtn.addEventListener("click", () => {
        const k = keyBtn.dataset.key;
        const curr = String(state.amount || "");
        if (k === "C") {
          setAmount(0);
        } else if (k === "BACK") {
          setAmount(curr.length > 1 ? curr.slice(0, -1) : 0);
        } else if (curr.length < 8) {
          setAmount(curr === "0" ? k : curr + k);
        }
      });
    });

    el("autoSplitDenomBtn").addEventListener("click", () => {
      if (state.amount <= 0) {
        showError("amountError", "Enter an amount first, then click Auto-split Notes.");
        return;
      }
      autoSplitDenoms(state.amount);
    });

    el("clearDenomBtn").addEventListener("click", () => {
      resetDenominations();
      renderPreviews();
    });

    el("proceedToReviewBtn").addEventListener("click", () => {
      if (!state.currentAccount) {
        goToStep(1);
        return;
      }
      if (!state.amount || state.amount <= 0) {
        window.VoiceGuide.beepError();
        window.VoiceGuide.say("invalidAmount");
        showError("amountError", "Please enter a valid amount greater than ₹0.");
        return;
      }
      if (state.txnType === "WITHDRAWAL" && state.amount > state.currentAccount.balance) {
        window.VoiceGuide.beepError();
        window.VoiceGuide.say("insufficientBalance", { balance: state.currentAccount.balance });
        showError(
          "amountError",
          `Insufficient balance! Available balance is ${formatINR(state.currentAccount.balance)}.`
        );
        return;
      }

      // Update Step 3 summary cards
      const tx = buildCurrentTransaction(false);
      el("revChallanNo").textContent = tx.challanNo;
      el("revTxnType").textContent = tx.type;
      el("revAmount").textContent = formatINR(tx.amount);
      el("revNewBalance").textContent = formatINR(tx.newBalance);

      hideError("amountError");
      el("printerFeedback").classList.add("hidden");
      goToStep(3);
      window.VoiceGuide.say("reviewReady", { type: state.txnType, amount: state.amount });
    });
  }

  /* ===================== Step 3: Review & Thermal Print ===================== */
  function bindStep3Print() {
    document.querySelectorAll("#previewTabSegment .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.previewMode = btn.dataset.preview;
        document.querySelectorAll("#previewTabSegment .seg-btn").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        el("thermalSlotWrapper").classList.toggle("hidden", state.previewMode !== "thermal");
        el("slipPreviewMount").classList.toggle("hidden", state.previewMode !== "slip");
      });
    });

    document.querySelectorAll("#printModeSegment .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.printMode = btn.dataset.mode;
        document.querySelectorAll("#printModeSegment .seg-btn").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        if (state.printMode === "thermal58") {
          el("thermalPreviewMount").className = "receipt-mount size-58";
        } else if (state.printMode === "thermal80") {
          el("thermalPreviewMount").className = "receipt-mount size-80";
        }
        renderPreviews();
      });
    });

    document.querySelectorAll("#maskToggleSegment .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.maskAccount = btn.dataset.mask === "masked";
        document.querySelectorAll("#maskToggleSegment .seg-btn").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        renderPreviews();
      });
    });

    el("printChallanBtn").addEventListener("click", () => {
      const tx = ensureCommittedTransaction();
      window.VoiceGuide.say("printing");
      window.VoiceGuide.playPrintSound();

      // Trigger visual feed animation on thermal preview
      const mount = el("thermalPreviewMount");
      mount.classList.remove("printing-anim");
      void mount.offsetWidth;
      mount.classList.add("printing-anim");

      // Show completion UI
      el("challanStatusPill").textContent = "PRINTED";
      el("challanStatusPill").className = "status-pill printed";
      el("completionDesc").textContent =
        `Challan ${tx.challanNo} saved. ${tx.holderName}'s new balance is ${formatINR(tx.newBalance)}.`;
      el("completionCard").classList.remove("hidden");

      // Render into dedicated print target & invoke browser print
      printTransaction(tx, state.printMode);

      setTimeout(() => window.VoiceGuide.say("completed"), 600);
    });

    el("downloadEscPosBtn").addEventListener("click", () => {
      const tx = ensureCommittedTransaction();
      const width = state.printMode === "thermal58" ? "58" : "80";
      const bytes = window.EscPos.buildChallanEscPos(tx, {
        paperWidth: width,
        maskAccount: state.maskAccount
      });
      window.EscPos.downloadBin(bytes, `${tx.challanNo}-${width}mm.bin`);
      showPrinterFeedback(`Downloaded ${tx.challanNo}-${width}mm.bin (${bytes.length} bytes of raw ESC/POS commands).`);
    });

    el("webSerialPrintBtn").addEventListener("click", async () => {
      const tx = ensureCommittedTransaction();
      const width = state.printMode === "thermal58" ? "58" : "80";
      const bytes = window.EscPos.buildChallanEscPos(tx, {
        paperWidth: width,
        maskAccount: state.maskAccount
      });
      try {
        await window.EscPos.printViaWebSerial(bytes);
        window.VoiceGuide.say("completed");
        showPrinterFeedback(`Sent ${bytes.length} ESC/POS bytes directly to USB thermal printer.`);
      } catch (err) {
        showPrinterFeedback(err.message);
      }
    });

    el("backToStep2Btn").addEventListener("click", () => {
      if (state.activeTxSnapshot) {
        state.activeTxSnapshot = null;
        el("completionCard").classList.add("hidden");
        el("challanStatusPill").textContent = "READY";
        el("challanStatusPill").className = "status-pill ready";
      }
      goToStep(2);
    });
    el("resetKioskBtn").addEventListener("click", resetKioskFlow);
    el("newTxnBtn").addEventListener("click", resetKioskFlow);
  }

  function showPrinterFeedback(msg) {
    const f = el("printerFeedback");
    f.textContent = msg;
    f.classList.remove("hidden");
  }

  function ensureCommittedTransaction() {
    if (state.activeTxSnapshot) return state.activeTxSnapshot;
    const tx = buildCurrentTransaction(true);

    // Update account balance & persist
    const accIdx = state.accounts.findIndex((a) => a.id === state.currentAccount.id);
    if (accIdx !== -1) {
      state.accounts[accIdx].balance = tx.newBalance;
      state.currentAccount = state.accounts[accIdx];
      saveAccounts(state.accounts);
      el("acctBalanceDisplay").textContent = formatINR(tx.newBalance);
    }

    // Add to history
    state.history.unshift(tx);
    saveHistory(state.history);
    renderHistory();
    renderQuickPassbooks();

    state.activeTxSnapshot = tx;
    el("revChallanNo").textContent = tx.challanNo;
    el("revNewBalance").textContent = formatINR(tx.newBalance);
    renderPreviews();
    return tx;
  }

  function resetKioskFlow() {
    state.currentAccount = null;
    state.activeTxSnapshot = null;
    state.amount = 0;
    state.txnType = "DEPOSIT";
    state.phone = "";
    state.remarks = "";
    resetDenominations();
    el("barcodeInput").value = "";
    el("completionCard").classList.add("hidden");
    el("printerFeedback").classList.add("hidden");
    hideError("scanError");
    hideError("amountError");
    goToStep(1);
    window.VoiceGuide.say("welcome");
    el("barcodeInput").focus();
  }

  /* ===================== Build Transaction & HTML Templates ===================== */
  function buildCurrentTransaction(commitSeq) {
    const now = formatDateTime(new Date());
    const acc = state.currentAccount || {
      barcodeId: "PENDING",
      holderName: "—",
      accountNumber: "000000000000",
      ifsc: BANK_INFO.ifsc,
      branch: BANK_INFO.branch,
      accountType: "Savings",
      balance: 0
    };

    const amount = Number(state.amount) || 0;
    const prevBalance = Number(acc.balance) || 0;
    const newBalance = state.txnType === "DEPOSIT"
      ? prevBalance + amount
      : Math.max(0, prevBalance - amount);

    const denomsUsed = DENOMINATIONS
      .map((note) => ({ note, count: state.denoms[note] || 0 }))
      .filter((d) => d.count > 0);

    return {
      challanNo: commitSeq ? commitChallanNo() : peekNextChallanNo(),
      bankShort: BANK_INFO.shortName,
      bankName: BANK_INFO.fullName,
      branch: acc.branch || BANK_INFO.branch,
      ifsc: acc.ifsc || BANK_INFO.ifsc,
      dateStr: now.dateStr,
      timeStr: now.timeStr,
      barcodeId: acc.barcodeId,
      holderName: acc.holderName,
      accountNumber: acc.accountNumber,
      accountType: acc.accountType,
      phone: state.phone || "",
      remarks: state.remarks || "",
      type: state.txnType,
      amount,
      amountWords: numberToWordsINR(amount),
      denominations: denomsUsed,
      prevBalance,
      newBalance
    };
  }

  function renderThermalHtml(tx, options) {
    const opts = Object.assign({ width: "80", maskAccount: false }, options || {});
    const accDisplay = opts.maskAccount && tx.accountNumber.length > 4
      ? "XXXX" + tx.accountNumber.slice(-4)
      : tx.accountNumber;

    const denomRows = tx.denominations && tx.denominations.length
      ? `
        <hr class="tr-rule" />
        <div class="tr-bold tr-small">DENOMINATIONS</div>
        <table class="tr-denom-table">
          <tbody>
            ${tx.denominations.map((d) => `
              <tr>
                <td>₹${d.note} × ${d.count}</td>
                <td class="num">₹${(d.note * d.count).toLocaleString("en-IN")}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      `
      : "";

    return `
      <div class="thermal-receipt ${opts.width === "58" ? "w58" : ""}">
        <div class="tr-center">
          <div class="tr-bank">${escapeHtml(tx.bankShort)}</div>
          <div class="tr-small">${escapeHtml(tx.branch)}</div>
          <div class="tr-small">IFSC: ${escapeHtml(tx.ifsc)}</div>
          <hr class="tr-rule-double" />
          <div class="tr-badge">${tx.type === "DEPOSIT" ? "CASH DEPOSIT CHALLAN" : "CASH WITHDRAWAL CHALLAN"}</div>
        </div>

        <hr class="tr-rule" />
        <div class="tr-row"><span class="tr-lbl">Challan No</span><span class="tr-val">${escapeHtml(tx.challanNo)}</span></div>
        <div class="tr-row"><span class="tr-lbl">Date</span><span class="tr-val">${escapeHtml(tx.dateStr)}</span></div>
        <div class="tr-row"><span class="tr-lbl">Time</span><span class="tr-val">${escapeHtml(tx.timeStr)}</span></div>
        <div class="tr-row"><span class="tr-lbl">Passbook ID</span><span class="tr-val">${escapeHtml(tx.barcodeId)}</span></div>

        <hr class="tr-rule" />
        <div class="tr-row"><span class="tr-lbl">A/C Holder</span><span class="tr-val">${escapeHtml(tx.holderName)}</span></div>
        <div class="tr-row"><span class="tr-lbl">A/C No</span><span class="tr-val">${escapeHtml(accDisplay)}</span></div>
        <div class="tr-row"><span class="tr-lbl">A/C Type</span><span class="tr-val">${escapeHtml(tx.accountType)}</span></div>
        ${tx.phone ? `<div class="tr-row"><span class="tr-lbl">Mobile</span><span class="tr-val">${escapeHtml(tx.phone)}</span></div>` : ""}
        ${tx.remarks ? `<div class="tr-row"><span class="tr-lbl">Remarks</span><span class="tr-val">${escapeHtml(tx.remarks)}</span></div>` : ""}

        <div class="tr-amount-box tr-center">
          <div class="tr-small tr-bold">AMOUNT</div>
          <div class="tr-amount-big">${formatINR(tx.amount)}</div>
          <div class="tr-words">${escapeHtml(tx.amountWords)}</div>
        </div>

        ${denomRows}

        <hr class="tr-rule" />
        <div class="tr-row"><span class="tr-lbl">Prev Bal</span><span class="tr-val">${formatINR(tx.prevBalance)}</span></div>
        <div class="tr-row tr-bold"><span class="tr-lbl">New Bal</span><span class="tr-val">${formatINR(tx.newBalance)}</span></div>

        <div class="tr-barcode">
          ${window.Barcode128.renderSvg(tx.challanNo, { height: 42, quietZone: 8 })}
          <div class="tr-barcode-txt">${escapeHtml(tx.challanNo)}</div>
        </div>

        <div class="tr-sign-line">
          <span>Customer Sign</span>
          <span>Cashier / Stamp</span>
        </div>

        <hr class="tr-rule" />
        <div class="tr-center tr-small">
          <div>Thank you for banking with us!</div>
          <div>Toll-Free: ${escapeHtml(BANK_INFO.tollFree)}</div>
          <div>*** Auto-Filled Kiosk Copy ***</div>
        </div>
      </div>
    `;
  }

  function renderBankSlipHtml(tx, options) {
    const opts = Object.assign({ maskAccount: false }, options || {});
    const isDep = tx.type === "DEPOSIT";
    const accChars = (opts.maskAccount && tx.accountNumber.length > 4
      ? "XXXXXXXX" + tx.accountNumber.slice(-4)
      : String(tx.accountNumber)
    ).slice(0, 14).split("");

    const denomRows = DENOMINATIONS.map((n) => {
      const hit = (tx.denominations || []).find((d) => d.note === n);
      const cnt = hit ? hit.count : 0;
      return `
        <tr>
          <td>₹${n} ×</td>
          <td class="num">${cnt || ""}</td>
          <td class="num">${cnt ? (n * cnt).toLocaleString("en-IN") : ""}</td>
        </tr>
      `;
    }).join("");

    return `
      <div class="bank-slip ${isDep ? "deposit-theme" : "withdrawal-theme"}">
        <div class="bs-head">
          <div>
            <div class="bs-bank-title">${escapeHtml(tx.bankName)}</div>
            <div class="bs-branch">${escapeHtml(tx.branch)} &nbsp;|&nbsp; IFSC: ${escapeHtml(tx.ifsc)}</div>
          </div>
          <span class="bs-type-tag ${isDep ? "dep" : "wd"}">${isDep ? "PAY-IN SLIP (DEPOSIT)" : "WITHDRAWAL SLIP"}</span>
        </div>

        <div class="bs-meta-row">
          <div>
            <div class="bs-box-label">Account Number</div>
            <div class="bs-digits">
              ${accChars.map((ch) => `<span class="bs-digit-box">${escapeHtml(ch)}</span>`).join("")}
            </div>
          </div>
          <div>
            <div class="bs-box-label">Date / Challan No.</div>
            <div class="bs-value-line">${escapeHtml(tx.dateStr)} &nbsp;•&nbsp; ${escapeHtml(tx.challanNo)}</div>
          </div>
        </div>

        <div class="bs-meta-row">
          <div>
            <div class="bs-box-label">Account Holder Name</div>
            <div class="bs-value-line">${escapeHtml(tx.holderName)}</div>
          </div>
          <div>
            <div class="bs-box-label">Account Type &amp; Passbook ID</div>
            <div class="bs-value-line">${escapeHtml(tx.accountType)} &nbsp;/&nbsp; ${escapeHtml(tx.barcodeId)}</div>
          </div>
        </div>

        <div class="bs-amount-panel">
          <div class="bs-amount-words">
            <div class="bs-box-label">Amount in Words</div>
            <div>${escapeHtml(tx.amountWords)}</div>
          </div>
          <div class="bs-amount-fig">${formatINR(tx.amount)}</div>
        </div>

        <table class="bs-denom-table">
          <thead>
            <tr>
              <th>Denomination</th>
              <th style="text-align:right">Pieces</th>
              <th style="text-align:right">Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            ${denomRows}
            <tr>
              <th colspan="2">Total Amount</th>
              <td class="num"><strong>${formatINR(tx.amount)}</strong></td>
            </tr>
          </tbody>
        </table>

        <div class="bs-sign-row">
          <div>Depositor / Holder Signature</div>
          <div>Teller / Authorised Signatory</div>
        </div>

        <div class="bs-perforation"><span>✂ CUSTOMER COUNTERFOIL COPY</span></div>

        <div class="bs-counterfoil">
          <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:4px;">
            <strong>${escapeHtml(tx.bankShort)} — ${isDep ? "DEPOSIT" : "WITHDRAWAL"}</strong>
            <span>${escapeHtml(tx.dateStr)}</span>
          </div>
          <div><strong>A/C:</strong> ${escapeHtml(tx.holderName)} (${escapeHtml(opts.maskAccount ? "XXXX" + tx.accountNumber.slice(-4) : tx.accountNumber)})</div>
          <div><strong>Amount:</strong> ${formatINR(tx.amount)} &nbsp;|&nbsp; <strong>New Bal:</strong> ${formatINR(tx.newBalance)}</div>
          <div class="bs-barcode-row">
            ${window.Barcode128.renderSvg(tx.challanNo, { height: 28, quietZone: 8 })}
            <div style="font-family:var(--font-mono);font-size:9px;letter-spacing:0.12em;">${escapeHtml(tx.challanNo)}</div>
          </div>
        </div>
      </div>
    `;
  }

  function renderPreviews() {
    const tx = state.activeTxSnapshot || buildCurrentTransaction(false);
    const width = state.printMode === "thermal58" ? "58" : "80";

    el("thermalPreviewMount").innerHTML = renderThermalHtml(tx, {
      width,
      maskAccount: state.maskAccount
    });
    el("slipPreviewMount").innerHTML = renderBankSlipHtml(tx, {
      maskAccount: state.maskAccount
    });
  }

  function printTransaction(tx, mode) {
    const root = el("printRoot");
    document.body.classList.remove(
      "print-mode-thermal80",
      "print-mode-thermal58",
      "print-mode-challan",
      "print-mode-sticker"
    );

    if (mode === "challan") {
      document.body.classList.add("print-mode-challan");
      root.innerHTML = renderBankSlipHtml(tx, { maskAccount: state.maskAccount });
    } else {
      const w = mode === "thermal58" ? "58" : "80";
      document.body.classList.add(`print-mode-thermal${w}`);
      root.innerHTML = renderThermalHtml(tx, { width: w, maskAccount: state.maskAccount });
    }

    const cleanup = () => {
      document.body.classList.remove(
        "print-mode-thermal80",
        "print-mode-thermal58",
        "print-mode-challan",
        "print-mode-sticker"
      );
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
  }

  /* ===================== View 2: Accounts & Barcodes CRUD ===================== */
  function bindAccountsView() {
    el("openAddAccountBtn").addEventListener("click", () => openAccountForm(null));
    el("cancelAccountFormBtn").addEventListener("click", () => {
      el("accountEditorPanel").classList.add("hidden");
    });

    el("resetDemoDataBtn").addEventListener("click", () => {
      if (!confirm("Reset mock accounts back to default sample accounts?")) return;
      state.accounts = resetAccounts();
      renderAccountsGrid();
      renderQuickPassbooks();
    });

    el("accountForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const id = el("editAccountId").value;
      const barcodeId = el("fBarcode").value.trim().toUpperCase();

      const duplicate = state.accounts.find(
        (a) => a.barcodeId.toUpperCase() === barcodeId && a.id !== id
      );
      if (duplicate) {
        alert(`Barcode ID "${barcodeId}" already belongs to ${duplicate.holderName}.`);
        return;
      }

      const payload = {
        id: id || "acc-" + Date.now(),
        barcodeId,
        holderName: el("fHolder").value.trim(),
        accountNumber: el("fAccNum").value.trim(),
        ifsc: el("fIfsc").value.trim().toUpperCase(),
        branch: el("fBranch").value.trim(),
        accountType: el("fType").value,
        balance: Math.max(0, Number(el("fBalance").value) || 0),
        phone: el("fPhone").value.trim()
      };

      if (id) {
        const idx = state.accounts.findIndex((a) => a.id === id);
        if (idx !== -1) state.accounts[idx] = payload;
      } else {
        state.accounts.push(payload);
      }

      saveAccounts(state.accounts);
      el("accountEditorPanel").classList.add("hidden");
      renderAccountsGrid();
      renderQuickPassbooks();
    });
  }

  function openAccountForm(acc) {
    el("accountEditorPanel").classList.remove("hidden");
    el("accountEditorTitle").textContent = acc ? `Edit Account — ${acc.holderName}` : "Add New Mock Account";
    el("editAccountId").value = acc ? acc.id : "";
    el("fBarcode").value = acc ? acc.barcodeId : "PB" + Math.floor(100205 + Math.random() * 790);
    el("fHolder").value = acc ? acc.holderName : "";
    el("fAccNum").value = acc ? acc.accountNumber : "";
    el("fIfsc").value = acc ? acc.ifsc : BANK_INFO.ifsc;
    el("fBranch").value = acc ? acc.branch : "Anna Nagar, Chennai";
    el("fType").value = acc ? acc.accountType : "Savings";
    el("fBalance").value = acc ? acc.balance : 10000;
    el("fPhone").value = acc ? acc.phone || "" : "";
    el("fHolder").focus();
  }

  function renderAccountsGrid() {
    const grid = el("accountsGrid");
    grid.innerHTML = "";
    state.accounts.forEach((acc) => {
      const card = document.createElement("div");
      card.className = "acct-manage-card";
      card.innerHTML = `
        <div class="amc-head">
          <div>
            <h4>${escapeHtml(acc.holderName)}</h4>
            <span class="acct-type-badge" style="background:var(--navy-100);color:var(--navy-800);">${escapeHtml(acc.accountType)}</span>
          </div>
          <span class="bal">${formatINR(acc.balance)}</span>
        </div>
        <div class="amc-details">
          <div>A/C: <code>${escapeHtml(acc.accountNumber)}</code></div>
          <div>IFSC: <code>${escapeHtml(acc.ifsc)}</code></div>
          <div>Branch: ${escapeHtml(acc.branch)}</div>
        </div>
        <div class="amc-barcode">
          ${window.Barcode128.renderSvg(acc.barcodeId, { height: 48, quietZone: 10 })}
          <div>${escapeHtml(acc.barcodeId)}</div>
        </div>
        <div class="amc-actions">
          <button type="button" class="btn btn-primary btn-sm" data-action="scan">Scan Now</button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="print-sticker">Print Sticker</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="edit">Edit</button>
          <button type="button" class="btn btn-danger-outline btn-sm" data-action="delete">Delete</button>
        </div>
      `;

      card.querySelector('[data-action="scan"]').addEventListener("click", () => {
        switchView("kiosk");
        el("barcodeInput").value = acc.barcodeId;
        selectAccount(acc);
      });

      card.querySelector('[data-action="print-sticker"]').addEventListener("click", () => {
        document.body.classList.add("print-mode-sticker");
        el("printRoot").innerHTML = `
          <div style="font-family:var(--font-sans);">
            <div style="font-weight:800;font-size:13px;">${escapeHtml(BANK_INFO.shortName)} PASSBOOK</div>
            <div style="font-size:12px;margin:2px 0 6px;">${escapeHtml(acc.holderName)} • ${escapeHtml(acc.accountNumber)}</div>
            ${window.Barcode128.renderSvg(acc.barcodeId, { height: 60, quietZone: 10 })}
            <div style="font-family:var(--font-mono);font-size:13px;font-weight:700;letter-spacing:0.18em;margin-top:4px;">${escapeHtml(acc.barcodeId)}</div>
          </div>
        `;
        const cleanup = () => {
          document.body.classList.remove("print-mode-sticker");
          window.removeEventListener("afterprint", cleanup);
        };
        window.addEventListener("afterprint", cleanup);
        window.print();
      });

      card.querySelector('[data-action="edit"]').addEventListener("click", () => openAccountForm(acc));

      card.querySelector('[data-action="delete"]').addEventListener("click", () => {
        if (state.accounts.length <= 1) {
          alert("Keep at least one account in the mock database.");
          return;
        }
        if (!confirm(`Delete account for ${acc.holderName}?`)) return;
        state.accounts = state.accounts.filter((a) => a.id !== acc.id);
        saveAccounts(state.accounts);
        renderAccountsGrid();
        renderQuickPassbooks();
      });

      grid.appendChild(card);
    });
  }

  /* ===================== View 3: History ===================== */
  function bindHistoryView() {
    el("exportHistoryCsvBtn").addEventListener("click", exportHistoryCsv);
    el("clearHistoryBtn").addEventListener("click", () => {
      if (!state.history.length) return;
      if (!confirm("Clear all printed challan history?")) return;
      state.history = [];
      saveHistory(state.history);
      renderHistory();
    });
  }

  function renderHistory() {
    el("historyCountBadge").textContent = String(state.history.length);
    const body = el("historyTableBody");
    const empty = el("historyEmptyState");
    body.innerHTML = "";

    if (!state.history.length) {
      empty.classList.remove("hidden");
      return;
    }
    empty.classList.add("hidden");

    state.history.forEach((tx) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td style="font-family:var(--font-mono);font-weight:700;">${escapeHtml(tx.challanNo)}</td>
        <td>${escapeHtml(tx.dateStr)}<br><small style="color:var(--text-muted)">${escapeHtml(tx.timeStr)}</small></td>
        <td><span class="txn-pill ${tx.type}">${tx.type}</span></td>
        <td>${escapeHtml(tx.holderName)}</td>
        <td style="font-family:var(--font-mono);">${escapeHtml(tx.accountNumber)}</td>
        <td class="num"><strong>${formatINR(tx.amount)}</strong></td>
        <td class="num">${formatINR(tx.newBalance)}</td>
        <td><button type="button" class="btn btn-secondary btn-sm">Reprint</button></td>
      `;
      tr.querySelector("button").addEventListener("click", () => {
        printTransaction(tx, state.printMode);
      });
      body.appendChild(tr);
    });
  }

  function exportHistoryCsv() {
    if (!state.history.length) {
      alert("No transactions to export yet.");
      return;
    }
    const headers = ["ChallanNo", "Date", "Time", "Type", "BarcodeID", "HolderName", "AccountNumber", "IFSC", "Amount", "PrevBalance", "NewBalance", "Remarks"];
    const rows = state.history.map((tx) => [
      tx.challanNo, tx.dateStr, tx.timeStr, tx.type, tx.barcodeId,
      tx.holderName, tx.accountNumber, tx.ifsc, tx.amount, tx.prevBalance, tx.newBalance, tx.remarks || ""
    ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));

    const csv = [headers.join(","), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bank-challan-history.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ===================== Helpers ===================== */
  function showError(id, msg) {
    const box = el(id);
    box.textContent = msg;
    box.classList.remove("hidden");
  }

  function hideError(id) {
    el(id).classList.add("hidden");
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  document.addEventListener("DOMContentLoaded", init);
})();
