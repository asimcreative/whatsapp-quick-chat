/**
 * Phone number normalisation for wa.me / WhatsApp Web links.
 *
 * WhatsApp expects the full international number as digits only, without
 * "+", "00" or a national trunk prefix ("0"). This module turns whatever a
 * user selects or types ("0300-1234567", "+92 (300) 123 4567", "0044 7911
 * 123456", Urdu digits, ...) into that form, or explains why it can't.
 */

export const PK_COUNTRY_CODE = '92';

/** E.164 numbers are at most 15 digits; anything under 8 is not a real full number. */
const MIN_DIGITS = 8;
const MAX_DIGITS = 15;

/** Pakistani mobile: optional +92 / 0092 / 92 / 0 prefix, then 3XXXXXXXXX. */
const PK_MOBILE = /^(?:\+92|0092|92|0)(3\d{9})$/;

/** Characters people use to group digits. Removed before parsing. */
const SEPARATORS = /[\s\-(). ‐-―−/]/g;

/**
 * Converts Eastern Arabic (٠-٩) and Extended Arabic-Indic / Urdu (۰-۹)
 * digits to ASCII so a number copied from Urdu text still works.
 * @param {string} value
 * @returns {string}
 */
export function toAsciiDigits(value) {
  return value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/**
 * Validates a country calling code (1-4 digits, no leading zero).
 * @param {unknown} code
 * @returns {boolean}
 */
export function isValidCountryCode(code) {
  return typeof code === 'string' && /^[1-9]\d{0,3}$/.test(code);
}

/** Quotes around a number and punctuation after it, picked up when selecting text in a sentence. */
const LEADING_PUNCTUATION = /^["'\u201C\u201D\u2018\u2019\u00AB\u00BB]+/;
const TRAILING_PUNCTUATION = /["'\u201C\u201D\u2018\u2019\u00AB\u00BB,;:!?\u060C\u061B\u061F\u06D4]+$/;

/**
 * Strips separators, surrounding quotes and punctuation, a leading "tel:" and
 * invisible marks, and converts digits to ASCII.
 * @param {string} raw
 * @returns {string}
 */
export function cleanNumber(raw) {
  return toAsciiDigits(String(raw ?? ''))
    .replace(/[​-‏‪-‮⁦-⁩﻿]/g, '')
    .trim()
    .replace(LEADING_PUNCTUATION, '')
    .replace(TRAILING_PUNCTUATION, '')
    .trim()
    .replace(/^tel:/i, '')
    .replace(SEPARATORS, '');
}

/**
 * "+44 (0)7911 123456" means: dial the 0 only inside the country. Removes the
 * "(0)" of a number that starts with "+" or "00"; other brackets are left alone.
 * @param {string} raw
 * @returns {string}
 */
function dropBracketedTrunkZero(raw) {
  const text = toAsciiDigits(String(raw ?? ''));
  return /^(?:\+|00)/.test(cleanNumber(text)) ? text.replace(/\(\s*0\s*\)/, '') : text;
}

/**
 * @typedef {{ ok: true, digits: string } | { ok: false, reason: string }} NormaliseResult
 */

/**
 * Normalises a phone number to WhatsApp's digits-only international format.
 *
 * Rules, in order:
 *  1. Pakistani mobiles in any common prefix form become 92XXXXXXXXXX.
 *     A bare leading "0" counts as Pakistani only when the default country code is 92.
 *  2. Numbers starting with "+" or "00" are taken as full international numbers.
 *  3. Numbers starting with a single "0" are national numbers: the trunk "0" is
 *     replaced by the default country code.
 *  4. Other bare digits: 11+ digits are taken as already international, shorter
 *     ones get the default country code prepended.
 *
 * @param {string} raw - Text selected or typed by the user.
 * @param {{ defaultCountryCode?: string }} [options]
 * @returns {NormaliseResult}
 */
export function normalizePhone(raw, options = {}) {
  const countryCode = isValidCountryCode(options.defaultCountryCode)
    ? options.defaultCountryCode
    : PK_COUNTRY_CODE;
  const isPkDefault = countryCode === PK_COUNTRY_CODE;
  const value = cleanNumber(dropBracketedTrunkZero(raw));

  if (value === '') {
    return { ok: false, reason: 'No number entered.' };
  }
  if (!/^\+?\d+$/.test(value)) {
    return { ok: false, reason: 'A phone number can only contain digits, spaces, dashes, brackets and a leading +.' };
  }

  const pk = value.match(PK_MOBILE);
  if (pk && (isPkDefault || !value.startsWith('0') || value.startsWith('00'))) {
    return { ok: true, digits: PK_COUNTRY_CODE + pk[1] };
  }

  let digits;
  if (value.startsWith('+')) {
    digits = value.slice(1);
  } else if (value.startsWith('00')) {
    digits = value.slice(2);
  } else if (value.startsWith('0')) {
    if (isPkDefault) {
      return { ok: false, reason: 'Pakistani mobile numbers look like 03XX-XXXXXXX. For other countries start with + and the country code.' };
    }
    digits = countryCode + value.slice(1);
  } else if (isPkDefault && /^3\d{9}$/.test(value)) {
    digits = PK_COUNTRY_CODE + value;
  } else if (value.length >= 11) {
    digits = value;
  } else {
    digits = countryCode + value;
  }

  return validateDigits(digits);
}

/**
 * @param {string} digits
 * @returns {NormaliseResult}
 */
function validateDigits(digits) {
  if (!/^\d+$/.test(digits) || digits.startsWith('0')) {
    return { ok: false, reason: 'The country code is missing or invalid.' };
  }
  if (digits.length < MIN_DIGITS) {
    return { ok: false, reason: 'That number is too short to be a full phone number.' };
  }
  if (digits.length > MAX_DIGITS) {
    return { ok: false, reason: 'That number is too long. International numbers have at most 15 digits.' };
  }
  if (digits.startsWith(PK_COUNTRY_CODE + '0')) {
    return { ok: false, reason: 'Remove the 0 after +92, e.g. +92 300 1234567.' };
  }
  return { ok: true, digits };
}

/**
 * Human friendly display of normalised digits, e.g. "+92 300 1234567".
 * Non-Pakistani numbers are shown as "+<digits>" because grouping rules vary by country.
 * @param {string} digits
 * @returns {string}
 */
export function formatForDisplay(digits) {
  const pk = /^92(3\d{2})(\d{7})$/.exec(digits);
  if (pk) return `+92 ${pk[1]} ${pk[2]}`;
  return `+${digits}`;
}
