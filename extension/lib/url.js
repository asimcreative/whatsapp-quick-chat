/**
 * Builds WhatsApp chat links.
 *
 * - wa.me:        https://wa.me/<digits>?text=<encoded>
 * - WhatsApp Web: https://web.whatsapp.com/send?phone=<digits>&text=<encoded>
 */

export const OPEN_MODES = Object.freeze({
  WA_ME: 'wa.me',
  WEB: 'web',
});

/**
 * Percent-encodes message text for a query string. Handles Urdu, emojis and
 * newlines (as %0A). Lone surrogates, which would make encodeURIComponent
 * throw, are replaced with U+FFFD first.
 * @param {string} text
 * @returns {string}
 */
export function encodeMessage(text) {
  const value = String(text ?? '').replace(/\r\n?/g, '\n');
  const wellFormed = typeof value.toWellFormed === 'function'
    ? value.toWellFormed()
    : value.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '�');
  return encodeURIComponent(wellFormed);
}

/**
 * @param {string} digits - Normalised international number, digits only.
 * @param {string} [text] - Optional pre-filled message. Whitespace-only text is ignored.
 * @param {string} [mode] - OPEN_MODES.WA_ME (default) or OPEN_MODES.WEB.
 * @returns {string}
 */
export function buildChatUrl(digits, text = '', mode = OPEN_MODES.WA_ME) {
  if (!/^[1-9]\d{7,14}$/.test(String(digits))) {
    throw new TypeError(`Invalid WhatsApp number: ${digits}`);
  }
  const hasText = typeof text === 'string' && text.trim() !== '';

  if (mode === OPEN_MODES.WEB) {
    const base = `https://web.whatsapp.com/send?phone=${digits}`;
    return hasText ? `${base}&text=${encodeMessage(text)}` : base;
  }

  const base = `https://wa.me/${digits}`;
  return hasText ? `${base}?text=${encodeMessage(text)}` : base;
}
