/* =====================================================================
   ESC/POS Raw Thermal Printer Command Builder (58mm & 80mm)
   Supports .bin download and direct USB/Serial printing via Web Serial API.
   ===================================================================== */

(function (global) {
  "use strict";

  const ESC = 0x1b;
  const GS = 0x1d;
  const LF = 0x0a;

  class EscPosBuilder {
    constructor(cols) {
      this.cols = cols || 42;
      this.bytes = [];
    }

    push(...vals) {
      for (const v of vals) this.bytes.push(v & 0xff);
      return this;
    }

    init() {
      return this.push(ESC, 0x40); // Initialize printer
    }

    align(mode) {
      const m = mode === "center" ? 1 : mode === "right" ? 2 : 0;
      return this.push(ESC, 0x61, m);
    }

    bold(on) {
      return this.push(ESC, 0x45, on ? 1 : 0);
    }

    size(doubleW, doubleH) {
      const n = (doubleW ? 0x10 : 0) | (doubleH ? 0x01 : 0);
      return this.push(GS, 0x21, n);
    }

    ascii(str) {
      // Replace rupee symbol and non-ASCII with clean ASCII fallback for thermal printers
      const clean = String(str || "")
        .replace(/₹/g, "Rs.")
        .replace(/[–—]/g, "-")
        .replace(/[^\x20-\x7E]/g, " ");
      for (let i = 0; i < clean.length; i++) {
        this.bytes.push(clean.charCodeAt(i));
      }
      return this;
    }

    line(str = "") {
      return this.ascii(str).push(LF);
    }

    pair(left, right) {
      const l = String(left || "").replace(/₹/g, "Rs.");
      const r = String(right || "").replace(/₹/g, "Rs.");
      const gap = Math.max(1, this.cols - l.length - r.length);
      return this.line(l + " ".repeat(gap) + r);
    }

    rule(ch = "-") {
      return this.line(ch.repeat(this.cols));
    }

    feed(lines = 1) {
      return this.push(ESC, 0x64, Math.max(0, Math.min(255, lines)));
    }

    code128(text) {
      const clean = String(text || "").replace(/[^\x20-\x7E]/g, "");
      if (!clean) return this;
      // Set barcode height to 56 dots, width 2, HRI below
      this.push(GS, 0x68, 56);
      this.push(GS, 0x77, 2);
      this.push(GS, 0x48, 2);
      // GS k 73 (n) {B + data
      this.push(GS, 0x6b, 73, clean.length + 2, 0x7b, 0x42);
      this.ascii(clean);
      return this.push(LF);
    }

    cut() {
      return this.feed(3).push(GS, 0x56, 66, 0);
    }

    build() {
      return new Uint8Array(this.bytes);
    }
  }

  function buildChallanEscPos(tx, options) {
    const opts = Object.assign({ paperWidth: "80", maskAccount: false }, options || {});
    const cols = opts.paperWidth === "58" ? 32 : 42;
    const b = new EscPosBuilder(cols);

    const accNo = opts.maskAccount
      ? "XXXX" + String(tx.accountNumber).slice(-4)
      : tx.accountNumber;

    b.init()
      .align("center")
      .bold(true)
      .size(true, true)
      .line(tx.bankShort || "SMART BANK")
      .size(false, false)
      .line(tx.bankName)
      .bold(false)
      .line(tx.branch + " | " + tx.ifsc)
      .rule("=")
      .bold(true)
      .line(tx.type === "DEPOSIT" ? "*** CASH DEPOSIT CHALLAN ***" : "*** CASH WITHDRAWAL CHALLAN ***")
      .bold(false)
      .rule("-")
      .align("left")
      .pair("Challan No:", tx.challanNo)
      .pair("Date:", tx.dateStr)
      .pair("Time:", tx.timeStr)
      .pair("Passbook ID:", tx.barcodeId)
      .rule("-")
      .pair("A/C Holder:", tx.holderName)
      .pair("A/C Number:", accNo)
      .pair("A/C Type:", tx.accountType);

    if (tx.phone) b.pair("Mobile:", tx.phone);
    if (tx.remarks) b.pair("Remarks:", tx.remarks);

    b.rule("-")
      .align("center")
      .bold(true)
      .size(false, true)
      .line("AMOUNT: Rs. " + Number(tx.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 }))
      .size(false, false)
      .bold(false)
      .align("left")
      .line(tx.amountWords)
      .rule("-");

    if (tx.denominations && tx.denominations.length) {
      b.bold(true).line("DENOMINATIONS").bold(false);
      for (const d of tx.denominations) {
        b.pair(`Rs.${d.note} x ${d.count}`, `Rs.${(d.note * d.count).toLocaleString("en-IN")}`);
      }
      b.rule("-");
    }

    b.pair("Prev Balance:", "Rs." + Number(tx.prevBalance).toLocaleString("en-IN", { minimumFractionDigits: 2 }))
      .bold(true)
      .pair("New Balance:", "Rs." + Number(tx.newBalance).toLocaleString("en-IN", { minimumFractionDigits: 2 }))
      .bold(false)
      .rule("-")
      .feed(1)
      .align("center")
      .code128(tx.challanNo)
      .feed(1)
      .line("Customer Sign: _____________")
      .feed(1)
      .line("Thank you for banking with us!")
      .line("Self-Service Challan Kiosk")
      .cut();

    return b.build();
  }

  function downloadBin(uint8, filename) {
    const blob = new Blob([uint8], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || "challan-escpos.bin";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function printViaWebSerial(uint8) {
    if (!("serial" in navigator)) {
      throw new Error("Web Serial API is not supported in this browser. Use Chrome or Edge, or click 'Download ESC/POS (.bin)'.");
    }
    const port = await navigator.serial.requestPort();
    await port.open({ baudRate: 9600 });
    try {
      const writer = port.writable.getWriter();
      await writer.write(uint8);
      writer.releaseLock();
    } finally {
      await port.close();
    }
  }

  global.EscPos = {
    buildChallanEscPos,
    downloadBin,
    printViaWebSerial
  };
})(window);
