import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeRichHtml,
  sanitizeUrl,
  normalizeUserLinkInput,
  sanitizeInlineStyle,
  normalizeToSafeHtml,
  tiptapJsonToHtml,
  extractPlainText,
  countWordsAndChars,
  buildRichTextSavePayload,
} from './richText';
import { detectFontsInHtml, findSupportedFont, RICH_TEXT_FONTS } from './fontLoader';

test('supports all 12 requested font families', () => {
  const expected = [
    'Inter',
    'Poppins',
    'Manrope',
    'Roboto',
    'Open Sans',
    'Montserrat',
    'Lato',
    'Nunito',
    'DM Sans',
    'Source Sans 3',
    'Playfair Display',
    'Merriweather',
  ];
  assert.equal(RICH_TEXT_FONTS.length, 12);
  for (const name of expected) {
    assert.ok(findSupportedFont(name), `Expected font ${name} to be supported`);
  }
});

test('preserves rich formatting tags, typography styles, lists, quotes, and tables', () => {
  const richHtml = `
    <h1 style="text-align: center">NECTA Form Four Guide</h1>
    <p><strong style="color: #0F3D75">Bold</strong> <em>Italic</em> <u>Underline</u> <s>Strike</s> H<sub>2</sub>O x<sup>2</sup></p>
    <p><span style="font-family: Poppins, sans-serif; font-size: 20px; color: #16803C">Styled Font</span> <mark style="background-color: #FEF08A">Highlight</mark></p>
    <ul><li>Bullet 1</li></ul>
    <ol><li>Step 1</li></ol>
    <blockquote>Study every day</blockquote>
    <hr />
    <table><tbody><tr><th>Subject</th><th>Grade</th></tr><tr><td>Physics</td><td>A</td></tr></tbody></table>
  `;
  const clean = sanitizeRichHtml(richHtml);

  assert.match(clean, /<h1 style="text-align: center">NECTA Form Four Guide<\/h1>/);
  assert.match(clean, /<strong style="color: #0F3D75">Bold<\/strong>/);
  assert.match(clean, /<u>Underline<\/u>/);
  assert.match(clean, /<sub>2<\/sub>/);
  assert.match(clean, /<sup>2<\/sup>/);
  assert.match(clean, /font-family: 'Poppins'|font-family: &#39;Poppins&#39;|font-family: "Poppins"/);
  assert.match(clean, /font-size: 20px/);
  assert.match(clean, /background-color: #FEF08A/);
  assert.match(clean, /<table><tbody><tr><th>Subject<\/th>/);
  assert.deepEqual(detectFontsInHtml(clean), ['Poppins']);
});

test('blocks XSS scripts, event handlers, iframes, SVGs, and dangerous URLs', () => {
  const malicious = `
    <p onclick="alert(1)">Hello</p>
    <script>alert('xss')</script>
    <img src="x" onerror="fetch('https://evil.test')" />
    <svg onload="alert(2)"><circle r="5"></circle></svg>
    <iframe src="https://evil.test"></iframe>
    <a href="javascript:alert(1)">Click Evil</a>
    <a href="JaVa\tScRiPt:alert(2)">Obfuscated Evil</a>
    <a href="data:text/html,<script>alert(3)</script>">Data Evil</a>
    <span style="background-image: url(javascript:alert(4)); position: fixed; color: #DC2626">Safe Color Only</span>
  `;

  const clean = sanitizeRichHtml(malicious);

  assert.doesNotMatch(clean, /<script/i);
  assert.doesNotMatch(clean, /onerror/i);
  assert.doesNotMatch(clean, /onload/i);
  assert.doesNotMatch(clean, /onclick/i);
  assert.doesNotMatch(clean, /<iframe/i);
  assert.doesNotMatch(clean, /<svg/i);
  assert.doesNotMatch(clean, /javascript:/i);
  assert.doesNotMatch(clean, /data:text\/html/i);
  assert.doesNotMatch(clean, /position:\s*fixed/i);
  assert.match(clean, /color: #DC2626/);
  assert.match(clean, /<p>Hello<\/p>/);
});

test('validates and hardens hyperlinks properly', () => {
  assert.equal(sanitizeUrl('https://www.necta.go.tz/results'), 'https://www.necta.go.tz/results');
  assert.equal(sanitizeUrl('mailto:info@lupanulla.co.tz'), 'mailto:info@lupanulla.co.tz');
  assert.equal(sanitizeUrl('tel:+255699479032'), 'tel:+255699479032');
  assert.equal(sanitizeUrl('#mitihani'), '#mitihani');
  assert.equal(sanitizeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeUrl('data:text/html,evil'), '');
  assert.equal(sanitizeUrl('//evil.com/phish'), '');

  assert.equal(normalizeUserLinkInput('necta.go.tz'), 'https://necta.go.tz/');
  assert.equal(normalizeUserLinkInput('javascript:void(0)'), '');

  const linked = sanitizeRichHtml('<a href="https://necta.go.tz">NECTA</a>');
  assert.match(linked, /rel="noopener noreferrer"/);
  assert.match(linked, /target="_blank"/);
});

test('sanitizes inline styles and blocks unsafe CSS values', () => {
  assert.equal(
    sanitizeInlineStyle('font-size: 24px; color: #0F3D75; text-align: justify; position: absolute'),
    'font-size: 24px; color: #0F3D75; text-align: justify'
  );
  assert.equal(sanitizeInlineStyle('font-size: 999px'), '');
  assert.equal(sanitizeInlineStyle('background: url(https://evil.test/x.png)'), '');
  assert.equal(sanitizeInlineStyle('color: expression(alert(1))'), '');
});

test('maintains backward compatibility with legacy plain-text content', () => {
  const legacyText = 'Line 1 <raw>\nLine 2\n\nSecond paragraph with & symbols.';
  const html = normalizeToSafeHtml(legacyText);
  assert.equal(
    html,
    '<p>Line 1 &lt;raw&gt;<br />Line 2</p><p>Second paragraph with &amp; symbols.</p>'
  );
});

test('converts Tiptap JSON structures to sanitized HTML', () => {
  const tiptapDoc = {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 2, textAlign: 'center' },
        content: [{ type: 'text', text: 'Biology Revision' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Photosynthesis',
            marks: [
              { type: 'bold' },
              { type: 'textStyle', attrs: { fontFamily: 'Merriweather', fontSize: '18px', color: '#16803C' } },
            ],
          },
          { type: 'text', text: ' — ' },
          {
            type: 'text',
            text: 'NECTA Guide',
            marks: [{ type: 'link', attrs: { href: 'https://necta.go.tz' } }],
          },
        ],
      },
    ],
  };

  const html = tiptapJsonToHtml(tiptapDoc);
  assert.match(html, /<h2 style="text-align: center">Biology Revision<\/h2>/);
  assert.match(html, /<strong>/);
  assert.match(html, /Merriweather/);
  assert.match(html, /font-size: 18px/);
  assert.match(html, /href="https:\/\/necta\.go\.tz\/"/);
});

test('extracts plain text, counts words/characters, and caps legacy plain description safely', () => {
  const html = '<h2>Physics Notes</h2><p>Force equals <strong>mass</strong> times acceleration.</p>';
  assert.equal(extractPlainText(html), 'Physics Notes Force equals mass times acceleration.');

  const counts = countWordsAndChars(html);
  assert.equal(counts.words, 7);
  assert.equal(counts.chars, 51);

  const payload = buildRichTextSavePayload(html, undefined, 25);
  assert.ok(payload.plainText.length <= 25);
  assert.equal(payload.wordCount, 7);
});
