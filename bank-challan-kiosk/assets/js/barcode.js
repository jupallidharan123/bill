/* =====================================================================
   Offline Code 128B SVG Barcode Generator (ISO/IEC 15417 compliant)
   Generates genuinely scannable vector barcodes with zero dependencies.
   ===================================================================== */

(function (global) {
  "use strict";

  // 107 bar/space width patterns (indices 0..106). Each digit is module width.
  const PATTERNS = [
    "212222","222122","222221","121223","121322","131222","122213","122312","132212","221213",
    "221312","231212","112232","122132","122231","113222","123122","123221","223211","221132",
    "221231","213212","223112","312131","311222","321122","321221","312212","322112","322211",
    "212123","212321","232121","111323","131123","131321","112313","132113","132311","211313",
    "231113","231311","112133","112331","132131","113123","113321","133121","313121","211331",
    "231131","213113","213311","213131","311123","311321","331121","312113","312311","332111",
    "314111","221411","431111","111224","111422","121124","121421","141122","141221","112214",
    "112412","122114","122411","142112","142211","241211","221114","413111","241112","134111",
    "111242","121142","121241","114212","124112","124211","411212","421112","421211","212141",
    "214121","412121","111143","111341","131141","114113","114311","411113","411311","113141",
    "114131","311141","411131","211412","211214","211232","2331112"
  ];

  const START_CODE_B = 104;
  const STOP_CODE = 106;

  function encodeCode128B(text) {
    const clean = String(text || "").replace(/[^\x20-\x7E]/g, "");
    if (!clean) return [];

    const codes = [START_CODE_B];
    let checksum = START_CODE_B;

    for (let i = 0; i < clean.length; i++) {
      const val = clean.charCodeAt(i) - 32;
      codes.push(val);
      checksum += val * (i + 1);
    }

    codes.push(checksum % 103);
    codes.push(STOP_CODE);
    return codes;
  }

  function renderSvg(text, options) {
    const opts = Object.assign(
      { height: 48, quietZone: 10, barColor: "#0d1b2a", bgColor: "#ffffff" },
      options || {}
    );
    const codes = encodeCode128B(text);
    if (!codes.length) return "";

    let pattern = "";
    for (let i = 0; i < codes.length; i++) {
      pattern += PATTERNS[codes[i]];
    }

    let x = opts.quietZone;
    let rects = "";

    for (let i = 0; i < pattern.length; i++) {
      const w = parseInt(pattern[i], 10);
      if (i % 2 === 0) {
        // Bar
        rects += `<rect x="${x}" y="0" width="${w}" height="${opts.height}" fill="${opts.barColor}" />`;
      }
      x += w;
    }

    const totalWidth = x + opts.quietZone;
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${opts.height}" ` +
      `preserveAspectRatio="none" role="img" aria-label="Barcode ${escapeAttr(text)}">` +
      `<rect width="${totalWidth}" height="${opts.height}" fill="${opts.bgColor}" />` +
      rects +
      `</svg>`
    );
  }

  function escapeAttr(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  global.Barcode128 = {
    encode: encodeCode128B,
    renderSvg: renderSvg
  };
})(window);
