/* =====================================================================
   Mock Banking Database, Indian Number-to-Words, & Bilingual Dictionary
   ===================================================================== */

(function (global) {
  "use strict";

  const STORAGE_KEYS = {
    accounts: "bcfm_accounts_v1",
    history: "bcfm_history_v1",
    seq: "bcfm_challan_seq_v1"
  };

  const BANK_INFO = {
    shortName: "KAVERI BANK",
    fullName: "Kaveri National Bank (Demo Kiosk)",
    branch: "Anna Nagar Branch, Chennai - 600040",
    ifsc: "KNBK0001042",
    tollFree: "1800-425-0000"
  };

  const DEFAULT_ACCOUNTS = [
    {
      id: "acc-1",
      barcodeId: "PB100201",
      holderName: "Arun Kumar S",
      accountNumber: "604512340101",
      ifsc: "KNBK0001042",
      branch: "Anna Nagar, Chennai",
      accountType: "Savings",
      balance: 48250.0,
      phone: "9840123456"
    },
    {
      id: "acc-2",
      barcodeId: "PB100202",
      holderName: "Priya Dharshini M",
      accountNumber: "604512340208",
      ifsc: "KNBK0001042",
      branch: "T. Nagar, Chennai",
      accountType: "Savings",
      balance: 19600.0,
      phone: "9444234567"
    },
    {
      id: "acc-3",
      barcodeId: "PB100203",
      holderName: "Murugan Selvam K",
      accountNumber: "604599000315",
      ifsc: "KNBK0001105",
      branch: "Gandhipuram, Coimbatore",
      accountType: "Current",
      balance: 142800.0,
      phone: "9789345678"
    },
    {
      id: "acc-4",
      barcodeId: "PB100204",
      holderName: "Lakshmi Narayanan",
      accountNumber: "604512340422",
      ifsc: "KNBK0001210",
      branch: "KK Nagar, Madurai",
      accountType: "Savings",
      balance: 3500.0,
      phone: "9003456789"
    }
  ];

  const DENOMINATIONS = [500, 200, 100, 50, 20, 10];

  const I18N = {
    en: {
      navKiosk: "Kiosk",
      navAccounts: "Accounts & Barcodes",
      navHistory: "History",
      voiceOn: "Voice On",
      voiceOff: "Muted",
      repeat: "Repeat",
      step1: "Scan Passbook",
      step2: "Type & Amount",
      step3: "Review & Print",
      scanTitle: "Scan Passbook Barcode",
      scanSubtitle: "Use a USB barcode scanner, webcam, or enter the passbook barcode ID manually.",
      scannerReady: "USB Scanner Ready",
      fetchBtn: "Fetch Account",
      fetchingAccount: "Fetching account details from bank database...",
      cameraTitle: "Camera Barcode Scanner",
      startCam: "Start Camera",
      stopCam: "Stop",
      cameraHint: "Hold passbook barcode steady inside the frame",
      demoPassbooks: "Quick Test Passbooks (Click to Simulate Scan)",
      manageAccounts: "+ Add / Edit Accounts",
      availBalance: "Available Balance",
      changeAccount: "Change Passbook",
      selectTxnType: "1. Select Transaction Type",
      depositTitle: "Deposit",
      depositSub: "Pay cash into account (வைப்பு)",
      withdrawalTitle: "Withdrawal",
      withdrawalSub: "Withdraw cash from account (பணம் எடுத்தல்)",
      enterAmount: "2. Enter Amount (₹)",
      contactLabel: "Mobile / Contact (Optional)",
      remarksLabel: "Remarks / Purpose (Optional)",
      denomTitle: "Cash Denomination Breakdown",
      denomSub: "Optional: count notes to auto-fill total amount",
      autoFillNotes: "Auto-split Notes",
      clearNotes: "Clear",
      denomTotal: "Denomination Total:",
      backBtn: "← Back",
      proceedReviewBtn: "Review Auto-Filled Challan →",
      reviewTitle: "Challan Ready to Print",
      reviewSub: "Verify the auto-filled bank challan on the right and print on your thermal printer.",
      lblChallanNo: "Challan No.",
      lblTxnType: "Transaction",
      lblAmount: "Amount",
      lblProjectedBal: "Updated Balance",
      printerSettings: "Thermal Printer Settings",
      paperSize: "Paper Format",
      privacyOption: "A/C Number on Receipt",
      printThermalBtn: "Confirm & Print Thermal Challan",
      directEscPos: "Direct USB Thermal (Web Serial)",
      downloadBin: "Download ESC/POS (.bin)",
      completeTitle: "Challan Printed & Saved!",
      newTxnBtn: "New Transaction",
      editDetailsBtn: "← Edit Amount / Type",
      startOverBtn: "Start Over",
      livePreviewTitle: "Live Auto-Filled Preview",
      accountsHeading: "Mock Accounts & Passbook Barcodes",
      accountsSub: "Add, edit, or print scannable Code 128 passbook barcodes for testing your scanner.",
      resetDemo: "Reset Sample Data",
      addAccountBtn: "+ Add Account",
      historyHeading: "Printed Challan History",
      historySub: "Review, reprint, or export past deposit and withdrawal challans."
    },
    ta: {
      navKiosk: "கியோஸ்க்",
      navAccounts: "கணக்குகள் & பார்கோடு",
      navHistory: "வரலாறு",
      voiceOn: "குரல் இயக்கம்",
      voiceOff: "அமைதி",
      repeat: "மீண்டும்",
      step1: "பாஸ்புக் ஸ்கேன்",
      step2: "வகை & தொகை",
      step3: "சரிபார் & பிரிண்ட்",
      scanTitle: "பாஸ்புக் பார்கோடை ஸ்கேன் செய்யவும்",
      scanSubtitle: "USB ஸ்கேனர், கேமரா அல்லது பார்கோடு எண்ணை உள்ளிட்டு கணக்கை பெறவும்.",
      scannerReady: "ஸ்கேனர் தயார்",
      fetchBtn: "விவரங்களைப் பெறு",
      fetchingAccount: "வங்கி கணக்கு விவரங்கள் பெறப்படுகின்றன...",
      cameraTitle: "கேமரா பார்கோடு ஸ்கேனர்",
      startCam: "கேமராவைத் திற",
      stopCam: "நிறுத்து",
      cameraHint: "பார்கோடை சட்டத்திற்குள் நேராகப் பிடிக்கவும்",
      demoPassbooks: "மாதிரி பாஸ்புக்குகள் (ஸ்கேன் செய்ய கிளிக் செய்க)",
      manageAccounts: "+ கணக்கைச் சேர் / திருத்து",
      availBalance: "கையிருப்புத் தொகை",
      changeAccount: "பாஸ்புக் மாற்று",
      selectTxnType: "1. பரிவர்த்தனை வகையைத் தேர்ந்தெடுக்கவும்",
      depositTitle: "வைப்பு (Deposit)",
      depositSub: "கணக்கில் பணம் செலுத்த",
      withdrawalTitle: "பணம் எடுத்தல் (Withdrawal)",
      withdrawalSub: "கணக்கிலிருந்து பணம் எடுக்க",
      enterAmount: "2. தொகையை உள்ளிடவும் (₹)",
      contactLabel: "மொபைல் எண் (விருப்பம்)",
      remarksLabel: "குறிப்பு / காரணம் (விருப்பம்)",
      denomTitle: "பண நோட்டுகள் கணக்கீடு",
      denomSub: "நோட்டுகளின் எண்ணிக்கையை உள்ளிட்டு மொத்தத்தைக் கணக்கிடலாம்",
      autoFillNotes: "தானாகப் பிரி",
      clearNotes: "அழி",
      denomTotal: "நோட்டுகள் மொத்தம்:",
      backBtn: "← பின்",
      proceedReviewBtn: "சல்லானை சரிபார் →",
      reviewTitle: "சல்லான் அச்சிடத் தயாராக உள்ளது",
      reviewSub: "வலதுபுறத்தில் தானாக நிரப்பப்பட்ட சல்லானை சரிபார்த்து பிரிண்ட் செய்யவும்.",
      lblChallanNo: "சல்லான் எண்",
      lblTxnType: "வகை",
      lblAmount: "தொகை",
      lblProjectedBal: "புதிய இருப்பு",
      printerSettings: "தெர்மல் பிரிண்டர் அமைப்புகள்",
      paperSize: "காகித அளவு",
      privacyOption: "கணக்கு எண் காட்சி",
      printThermalBtn: "உறுதிசெய்து தெர்மல் பிரிண்ட் செய்",
      directEscPos: "நேரடி USB பிரிண்டர் (Web Serial)",
      downloadBin: "ESC/POS பதிவிறக்கு (.bin)",
      completeTitle: "சல்லான் அச்சிடப்பட்டு சேமிக்கப்பட்டது!",
      newTxnBtn: "புதிய பரிவர்த்தனை",
      editDetailsBtn: "← தொகை / வகையை மாற்று",
      startOverBtn: "மீண்டும் தொடங்கு",
      livePreviewTitle: "தானியங்கி சல்லான் முன்னோட்டம்",
      accountsHeading: "மாதிரி கணக்குகள் & பார்கோடுகள்",
      accountsSub: "சோதனைக்காக கணக்குகளைச் சேர்க்கவும், திருத்தவும் மற்றும் பார்கோடை பிரிண்ட் செய்யவும்.",
      resetDemo: "மாதிரி தரவை மீட்டமை",
      addAccountBtn: "+ கணக்கைச் சேர்",
      historyHeading: "அச்சிடப்பட்ட சல்லான் வரலாறு",
      historySub: "முந்தைய வைப்பு மற்றும் எடுப்பு சல்லான்களை பார்க்கவும் மீண்டும் அச்சிடவும்."
    }
  };

  function safeParse(raw, fallback) {
    try {
      const v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch {
      return fallback;
    }
  }

  function loadAccounts() {
    const stored = safeParse(localStorage.getItem(STORAGE_KEYS.accounts), null);
    if (Array.isArray(stored) && stored.length) return stored;
    saveAccounts(DEFAULT_ACCOUNTS);
    return DEFAULT_ACCOUNTS.map((a) => ({ ...a }));
  }

  function saveAccounts(list) {
    localStorage.setItem(STORAGE_KEYS.accounts, JSON.stringify(list));
  }

  function resetAccounts() {
    const copy = DEFAULT_ACCOUNTS.map((a) => ({ ...a }));
    saveAccounts(copy);
    return copy;
  }

  function loadHistory() {
    const stored = safeParse(localStorage.getItem(STORAGE_KEYS.history), []);
    return Array.isArray(stored) ? stored : [];
  }

  function saveHistory(list) {
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(list));
  }

  function peekNextChallanNo() {
    const seq = (parseInt(localStorage.getItem(STORAGE_KEYS.seq), 10) || 41) + 1;
    const d = new Date();
    const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    return `CHL-${ymd}-${String(seq).padStart(4, "0")}`;
  }

  function commitChallanNo() {
    const seq = (parseInt(localStorage.getItem(STORAGE_KEYS.seq), 10) || 41) + 1;
    localStorage.setItem(STORAGE_KEYS.seq, String(seq));
    const d = new Date();
    const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    return `CHL-${ymd}-${String(seq).padStart(4, "0")}`;
  }

  // Indian numbering system words converter
  const ONES = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen"
  ];
  const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function twoDigitsToWords(n) {
    if (n < 20) return ONES[n];
    return TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : "");
  }

  function numberToWordsINR(amount) {
    const num = Math.floor(Number(amount) || 0);
    if (num <= 0) return "Zero Rupees";
    if (num > 999999999) return "Rupees " + num.toLocaleString("en-IN") + " Only";

    let n = num;
    const parts = [];

    const crore = Math.floor(n / 10000000);
    if (crore) {
      parts.push(numberToWordsINR(crore).replace(/^Rupees\s+|\s+Only$/g, "") + " Crore");
      n %= 10000000;
    }
    const lakh = Math.floor(n / 100000);
    if (lakh) {
      parts.push(twoDigitsToWords(lakh) + " Lakh");
      n %= 100000;
    }
    const thousand = Math.floor(n / 1000);
    if (thousand) {
      parts.push(twoDigitsToWords(thousand) + " Thousand");
      n %= 1000;
    }
    const hundred = Math.floor(n / 100);
    if (hundred) {
      parts.push(ONES[hundred] + " Hundred");
      n %= 100;
    }
    if (n > 0) {
      parts.push((parts.length ? "and " : "") + twoDigitsToWords(n));
    }

    return "Rupees " + parts.join(" ") + " Only";
  }

  function formatINR(num) {
    return "₹" + Number(num || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function formatDateTime(dateObj) {
    const d = dateObj || new Date();
    const dateStr = d.toLocaleDateString("en-IN", {
      day: "2-digit", month: "2-digit", year: "numeric"
    });
    const timeStr = d.toLocaleTimeString("en-IN", {
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true
    });
    return { dateStr, timeStr };
  }

  global.BankData = {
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
  };
})(window);
