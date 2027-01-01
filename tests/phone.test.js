import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePhone,
  cleanNumber,
  toAsciiDigits,
  isValidCountryCode,
  formatForDisplay,
} from '../extension/lib/phone.js';

const ok = (raw, options) => {
  const result = normalizePhone(raw, options);
  assert.equal(result.ok, true, `expected "${raw}" to be valid, got: ${result.reason}`);
  return result.digits;
};
const fail = (raw, options) => {
  const result = normalizePhone(raw, options);
  assert.equal(result.ok, false, `expected "${raw}" to be rejected, got ${result.digits}`);
  assert.equal(typeof result.reason, 'string');
  return result.reason;
};

describe('normalizePhone: Pakistani mobiles', () => {
  const expected = '923001234567';
  const forms = [
    '03001234567',
    '0300-1234567',
    '0300 1234567',
    '0300 123 4567',
    '(0300) 1234567',
    '0300.123.4567',
    '+923001234567',
    '+92 300 1234567',
    '+92-300-1234567',
    '+92 (300) 123-4567',
    '00923001234567',
    '0092 300 1234567',
    '923001234567',
    '3001234567',
    '  0300-1234567  ',
    'tel:+923001234567',
    ' 0300 1234567',
    '0300–1234567',
  ];
  for (const form of forms) {
    it(`"${form}" -> ${expected}`, () => assert.equal(ok(form), expected));
  }

  it('covers every network prefix 30x-34x', () => {
    for (const prefix of ['300', '311', '321', '333', '345', '355']) {
      assert.equal(ok(`0${prefix}7654321`), `92${prefix}7654321`);
    }
  });

  it('converts Urdu and Arabic-Indic digits', () => {
    assert.equal(ok('۰۳۰۰-۱۲۳۴۵۶۷'), expected);
    assert.equal(ok('٠٣٠٠١٢٣٤٥٦٧'), expected);
  });

  it('ignores invisible direction marks copied from RTL text', () => {
    assert.equal(ok('‪0300-1234567‬'), expected);
  });

  it('rejects malformed Pakistani numbers', () => {
    fail('0300-123456'); // too short
    fail('030012345678'); // too long national
    fail('0212345678'); // landline with trunk 0 is not a mobile
    fail('+9203001234567'); // 0 after country code
  });
});

describe('normalizePhone: international numbers', () => {
  it('accepts + and 00 prefixes', () => {
    assert.equal(ok('+44 7911 123456'), '447911123456');
    assert.equal(ok('0044 7911 123456'), '447911123456');
    assert.equal(ok('+1 (415) 555-2671'), '14155552671');
    assert.equal(ok('+971 50 123 4567'), '971501234567');
    assert.equal(ok('+966-55-123-4567'), '966551234567');
    assert.equal(ok('+91 98765 43210'), '919876543210');
  });

  it('drops a trunk zero in brackets after the country code', () => {
    assert.equal(ok('+44 (0)7911 123456'), '447911123456');
    assert.equal(ok('0049 (0) 1512 3456789'), '4915123456789');
    assert.equal(ok('tel:+44(0)7911123456'), '447911123456');
    assert.equal(ok('+92 (0)300 1234567'), '923001234567');
    assert.equal(ok('(0)7911 123456', { defaultCountryCode: '44' }), '447911123456', 'national numbers keep their own rule');
  });

  it('accepts a Pakistani landline when written internationally', () => {
    assert.equal(ok('+92 21 35123456'), '922135123456');
  });

  it('treats 11+ bare digits as already international', () => {
    assert.equal(ok('447911123456'), '447911123456');
  });

  it('enforces E.164 length limits', () => {
    fail('+12345'); // too short
    fail('+1234567890123456'); // 16 digits
    assert.equal(ok('+123456789012345'), '123456789012345'); // exactly 15
  });

  it('rejects a + followed by a zero', () => {
    fail('+0300 1234567');
  });
});

describe('normalizePhone: configurable default country code', () => {
  it('uses the default code for national numbers with a trunk 0', () => {
    assert.equal(ok('07911 123456', { defaultCountryCode: '44' }), '447911123456');
    assert.equal(ok('050 123 4567', { defaultCountryCode: '971' }), '971501234567');
  });

  it('prepends the default code to short bare numbers', () => {
    assert.equal(ok('4155552671', { defaultCountryCode: '1' }), '14155552671');
  });

  it('does not treat 03XX as Pakistani when the default is another country', () => {
    assert.equal(ok('0300 1234567', { defaultCountryCode: '44' }), '443001234567');
  });

  it('still recognises explicit +92 numbers whatever the default', () => {
    assert.equal(ok('+92 300 1234567', { defaultCountryCode: '44' }), '923001234567');
    assert.equal(ok('0092 300 1234567', { defaultCountryCode: '44' }), '923001234567');
  });

  it('falls back to 92 when the configured code is invalid', () => {
    assert.equal(ok('0300 1234567', { defaultCountryCode: '0' }), '923001234567');
    assert.equal(ok('0300 1234567', { defaultCountryCode: 'abc' }), '923001234567');
  });
});

describe('normalizePhone: invalid input', () => {
  it('rejects empty and non-numeric selections with a reason', () => {
    assert.match(fail(''), /No number/);
    assert.match(fail('   '), /No number/);
    assert.match(fail('call me'), /digits/);
    assert.match(fail('0300-1234567 ext 5'), /digits/);
    fail(null);
    fail(undefined);
  });

  it('ignores quotes and punctuation picked up with the selection', () => {
    const expected = '923001234567';
    for (const form of ['0300-1234567,', '+92 300 1234567;', '"0300-1234567"', '\u201C0300-1234567\u201D', '(0300) 1234567:', '0300-1234567!', '\u06F0\u06F3\u06F0\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u060C']) {
      assert.equal(ok(form), expected, form);
    }
    fail('0300,1234567');
  });

  it('ignores the Urdu full stop after a number at the end of a sentence', () => {
    for (const form of ['0300-1234567\u06D4', '\u06F0\u06F3\u06F0\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7 \u06D4']) {
      assert.equal(ok(form), '923001234567', form);
    }
    fail('0300\u06D41234567');
  });

  it('rejects a + in the middle', () => {
    fail('0300+1234567');
  });
});

describe('helpers', () => {
  it('cleanNumber strips separators', () => {
    assert.equal(cleanNumber(' +92 (300) 123-45.67 '), '+923001234567');
  });

  it('toAsciiDigits leaves other characters untouched', () => {
    assert.equal(toAsciiDigits('abc ۱۲۳'), 'abc 123');
  });

  it('isValidCountryCode', () => {
    assert.equal(isValidCountryCode('92'), true);
    assert.equal(isValidCountryCode('1'), true);
    assert.equal(isValidCountryCode('1264'), true);
    assert.equal(isValidCountryCode('0'), false);
    assert.equal(isValidCountryCode('12345'), false);
    assert.equal(isValidCountryCode('+92'), false);
    assert.equal(isValidCountryCode(92), false);
  });

  it('formatForDisplay groups Pakistani mobiles', () => {
    assert.equal(formatForDisplay('923001234567'), '+92 300 1234567');
    assert.equal(formatForDisplay('447911123456'), '+447911123456');
  });
});
