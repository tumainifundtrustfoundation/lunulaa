import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractYouTubeId,
  analyzeTextForMetadata,
  autoDetectLinkMetadata,
} from './linkAutoDetector';

describe('extractYouTubeId', () => {
  it('extracts IDs from watch, youtu.be, shorts, live, embed, and bare IDs', () => {
    assert.equal(extractYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
    assert.equal(extractYouTubeId('https://m.youtube.com/watch?si=abc&v=dQw4w9WgXcQ&t=30s'), 'dQw4w9WgXcQ');
    assert.equal(extractYouTubeId('https://youtu.be/dQw4w9WgXcQ?si=xyz123'), 'dQw4w9WgXcQ');
    assert.equal(extractYouTubeId('https://www.youtube.com/shorts/abcDEF12345?feature=share'), 'abcDEF12345');
    assert.equal(extractYouTubeId('https://www.youtube.com/live/xyz12345678?si=test'), 'xyz12345678');
    assert.equal(extractYouTubeId('https://www.youtube.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
    assert.equal(extractYouTubeId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
    assert.equal(extractYouTubeId('https://example.com/not-youtube'), null);
  });
});

describe('analyzeTextForMetadata', () => {
  it('detects subjects and form levels accurately without short-keyword false positives', () => {
    const physics = analyzeTextForMetadata("Newton's Laws of Motion - Form Three Physics NECTA Review 2025");
    assert.equal(physics.category, 'Physics');
    assert.equal(physics.type, 'Form 3 NECTA');
    assert.equal(physics.year, '2025');

    // Ensure "things" does NOT falsely trigger General Studies ("gs")
    const advMath = analyzeTextForMetadata('Top 5 Things to Master in Advanced Mathematics Form 6');
    assert.equal(advMath.category, 'Advanced Mathematics');
    assert.equal(advMath.type, 'Form 6');
  });
});

describe('autoDetectLinkMetadata', () => {
  it('never leaks raw YouTube URL into title if remote metadata lookup fails', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response('', { status: 500 })) as typeof fetch;

    try {
      const meta = await autoDetectLinkMetadata('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
      assert.equal(meta.youtubeId, 'dQw4w9WgXcQ');
      assert.equal(meta.title, '');
      assert.equal(meta.metadataFetched, false);
      assert.equal(meta.thumbnailUrl, 'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('populates title, author, subject, and level when YouTube metadata succeeds', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          title: 'Organic Chemistry - Form Four Alkanes & Alkenes',
          author_name: 'Mwl. Juma Science',
          thumbnail_url: 'https://i.ytimg.com/vi/abcDEF12345/hqdefault.jpg',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    try {
      const meta = await autoDetectLinkMetadata('https://youtu.be/abcDEF12345');
      assert.equal(meta.youtubeId, 'abcDEF12345');
      assert.equal(meta.title, 'Organic Chemistry - Form Four Alkanes & Alkenes');
      assert.equal(meta.authorName, 'Mwl. Juma Science');
      assert.equal(meta.category, 'Chemistry');
      assert.equal(meta.type, 'Form 4');
      assert.equal(meta.metadataFetched, true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
