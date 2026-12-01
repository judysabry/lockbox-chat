//
//  QRCode.js
//  LockBox
//
//  JavaScript version of QRCode.swift + QRCodeCard.swift: the teal card with white rounded modules
//  and a key badge in the middle. Uses the qrcodejs library for the QR maths.
//

/** The QR code's modules (true = filled), with the highest error correction so the badge can cover some. */
function qrMatrix(text) {
  for (const level of [QRCode.CorrectLevel.H, QRCode.CorrectLevel.Q, QRCode.CorrectLevel.M]) {
    try {
      const code = new QRCode(document.createElement('div'), { text, width: 64, height: 64, correctLevel: level });
      const model = code._oQRCode;
      return { count: model.getModuleCount(), isFilled: (r, c) => model.isDark(r, c) };
    } catch (e) { /* try a lower level */ }
  }
  return null;
}

/** SVG for the white modules, rounded corner squares and the key badge (QRCodePattern). */
function qrPatternSVG(matrix) {
  const count = matrix.count, center = count / 2, badgeRadius = count * 0.13;
  const isFinder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= count - 7) || (r >= count - 7 && c < 7);
  let d = '';
  for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) {
    if (!matrix.isFilled(r, c) || isFinder(r, c)) continue;
    if (Math.hypot(c + 0.5 - center, r + 0.5 - center) < badgeRadius) continue;
    d += `<rect x="${c + 0.06}" y="${r + 0.06}" width=".88" height=".88" rx=".3"/>`;
  }
  for (const [r, c] of [[0, 0], [0, count - 7], [count - 7, 0]]) {
    d += `<rect x="${c + 0.5}" y="${r + 0.5}" width="6" height="6" rx="1.6" fill="none" stroke="#fff" stroke-width="1"/><rect x="${c + 2}" y="${r + 2}" width="3" height="3" rx=".9"/>`;
  }
  const s = count * 0.11;
  return `<g fill="#fff">${d}</g><g transform="translate(${center - s / 2} ${center - s / 2}) scale(${s / 24})"><path d="M2 18v3c0 .6.4 1 1 1h4v-3h3v-3h2l1.4-1.4a6.5 6.5 0 1 0-4-4Z" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16.5" cy="7.5" r="1.2" fill="#fff"/></g>`;
}
