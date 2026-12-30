import test from 'node:test';
import assert from 'node:assert/strict';
import { swipeDirection } from '../src/lib/swipe.js';

function gesture(x, speed = 0, y = 0, width = 360) {
  return swipeDirection({ offset: { x, y }, velocity: { x: speed } }, width);
}

test('commit deliberate swipes in either direction relative to the card width', () => {
  assert.equal(gesture(80), 1);
  assert.equal(gesture(-80), -1);
  assert.equal(gesture(80, 0, 0, 940), 0);
  assert.equal(gesture(-111, 0, 0, 940), -1);
});

test('quick flicks count, but a short drag back toward the center cancels', () => {
  assert.equal(gesture(32, 750), 1);
  assert.equal(gesture(-32, -750), -1);
  assert.equal(gesture(32, -750), 0);
  assert.equal(gesture(-32, 750), 0);
  assert.equal(gesture(40, 100), 0);
});

test('ignore taps, shaky releases and mostly vertical gestures', () => {
  assert.equal(gesture(0), 0);
  assert.equal(gesture(-8, -1000), 0);
  assert.equal(gesture(120, 1200, -155), 0);
});
