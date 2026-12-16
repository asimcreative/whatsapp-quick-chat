import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildChatUrl, encodeMessage, OPEN_MODES } from '../extension/lib/url.js';

const NUMBER = '923001234567';

describe('buildChatUrl', () => {
  it('builds a bare wa.me link without text', () => {
    assert.equal(buildChatUrl(NUMBER), 'https://wa.me/923001234567');
    assert.equal(buildChatUrl(NUMBER, ''), 'https://wa.me/923001234567');
    assert.equal(buildChatUrl(NUMBER, '   \n '), 'https://wa.me/923001234567');
  });

  it('adds ?text= for wa.me links', () => {
    assert.equal(
      buildChatUrl(NUMBER, 'Hello there'),
      'https://wa.me/923001234567?text=Hello%20there',
    );
  });

  it('builds WhatsApp Web links with phone and text', () => {
    assert.equal(
      buildChatUrl(NUMBER, '', OPEN_MODES.WEB),
      'https://web.whatsapp.com/send?phone=923001234567',
    );
    assert.equal(
      buildChatUrl(NUMBER, 'Hi & bye', OPEN_MODES.WEB),
      'https://web.whatsapp.com/send?phone=923001234567&text=Hi%20%26%20bye',
    );
  });

  it('defaults to wa.me for unknown modes', () => {
    assert.match(buildChatUrl(NUMBER, 'x', 'something'), /^https:\/\/wa\.me\//);
  });

  it('rejects numbers that are not normalised', () => {
    assert.throws(() => buildChatUrl('03001234567'), TypeError);
    assert.throws(() => buildChatUrl('+923001234567'), TypeError);
    assert.throws(() => buildChatUrl('92300'), TypeError);
    assert.throws(() => buildChatUrl(''), TypeError);
  });

  it('round-trips Urdu text through URLSearchParams', () => {
    const text = 'السلام علیکم! آپ کا آرڈر تیار ہے۔';
    const url = new URL(buildChatUrl(NUMBER, text));
    assert.equal(url.searchParams.get('text'), text);
    assert.doesNotMatch(url.href.split('?')[1], /[^\x21-\x7e]/, 'query must be pure ASCII');
  });

  it('round-trips emojis including ZWJ sequences and flags', () => {
    const text = 'Thanks 🙏 👨‍👩‍👧 🇵🇰 ✅';
    const url = new URL(buildChatUrl(NUMBER, text, OPEN_MODES.WEB));
    assert.equal(url.searchParams.get('text'), text);
    assert.equal(url.searchParams.get('phone'), NUMBER);
  });

  it('encodes newlines as %0A and normalises CRLF', () => {
    const url = buildChatUrl(NUMBER, 'Line 1\r\nLine 2\nLine 3');
    assert.equal(url, 'https://wa.me/923001234567?text=Line%201%0ALine%202%0ALine%203');
  });

  it('encodes characters that would break the query string', () => {
    const text = 'a+b=c&d?e#f%g/h';
    const url = new URL(buildChatUrl(NUMBER, text));
    assert.equal(url.searchParams.get('text'), text);
    assert.equal(url.hash, '');
  });
});

describe('encodeMessage', () => {
  it('replaces lone surrogates instead of throwing', () => {
    assert.doesNotThrow(() => encodeMessage('broken \uD83D end'));
    assert.equal(decodeURIComponent(encodeMessage('broken \uD83D end')), 'broken � end');
  });

  it('treats null and undefined as empty', () => {
    assert.equal(encodeMessage(null), '');
    assert.equal(encodeMessage(undefined), '');
  });

  it('encodes a mixed Urdu + English + emoji message', () => {
    assert.equal(encodeMessage('شکریہ 👍'), '%D8%B4%DA%A9%D8%B1%DB%8C%DB%81%20%F0%9F%91%8D');
  });
});
