import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampNumber,
  getRevealOffset,
  getStaggerDelay,
  getParallaxRange,
} from './scrollMotion';

test('clampNumber clamps bounds and handles non-finite inputs', () => {
  assert.equal(clampNumber(5, 0, 10), 5);
  assert.equal(clampNumber(-4, 0, 10), 0);
  assert.equal(clampNumber(25, 0, 10), 10);
  assert.equal(clampNumber(Number.NaN, 2, 10), 2);
});

test('getRevealOffset maps each direction to GPU translation coordinates', () => {
  assert.deepEqual(getRevealOffset('up', 20), { x: 0, y: 20 });
  assert.deepEqual(getRevealOffset('down', 18), { x: 0, y: -18 });
  assert.deepEqual(getRevealOffset('left', 16), { x: 16, y: 0 });
  assert.deepEqual(getRevealOffset('right', 16), { x: -16, y: 0 });
  assert.deepEqual(getRevealOffset('none', 20), { x: 0, y: 0 });
  // Guards excessively large distances
  assert.deepEqual(getRevealOffset('up', 250), { x: 0, y: 64 });
});

test('getStaggerDelay computes smooth bounded delays for long grids', () => {
  assert.equal(getStaggerDelay(0), 0);
  assert.equal(getStaggerDelay(-3), 0);
  assert.equal(getStaggerDelay(2, 0.05, 0.4), 0.1);
  assert.equal(getStaggerDelay(30, 0.055, 0.38), 0.38);
});

test('getParallaxRange returns symmetric-ish GPU y shift bounds within safe limits', () => {
  assert.deepEqual(getParallaxRange(25), [-10, 25]);
  assert.deepEqual(getParallaxRange(0), [0, 0]);
  assert.deepEqual(getParallaxRange(120), [-24, 60]);
});
