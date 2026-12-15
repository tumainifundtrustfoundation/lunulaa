import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isRecentlyPosted } from './NewPostBadge';

describe('isRecentlyPosted', () => {
  it('returns true only for newly uploaded resources within the last 14 days', () => {
    const now = Date.now();
    assert.equal(isRecentlyPosted(now - 60_000, 5), true);
    assert.equal(isRecentlyPosted(new Date(now - 5 * 24 * 60 * 60 * 1000).toISOString(), 10), true);
    assert.equal(isRecentlyPosted({ seconds: Math.floor((now - 2 * 24 * 60 * 60 * 1000) / 1000) }), true);
  });

  it('returns false for older resources, missing dates, or bare calendar years even at index 0', () => {
    const now = Date.now();
    assert.equal(isRecentlyPosted(now - 20 * 24 * 60 * 60 * 1000, 0), false);
    assert.equal(isRecentlyPosted(2026, 0), false);
    assert.equal(isRecentlyPosted('2026', 0), false);
    assert.equal(isRecentlyPosted(null, 0), false);
    assert.equal(isRecentlyPosted(undefined, 1), false);
  });
});
