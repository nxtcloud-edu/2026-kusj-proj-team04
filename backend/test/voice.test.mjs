import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHodamVoice} from '../../frontend/src/hodam-sound.js';

test('전자음은 타이핑 때만 생성, 음소거 기억, 중단 시 오디오 해제', () => {
  const previousWindow = globalThis.window, previousStorage = globalThis.localStorage;
  let stored, tones = 0, closed = false;
  class AudioContext {
    state = 'running'; currentTime = 1; destination = {};
    resume() {this.state = 'running'; return Promise.resolve();}
    suspend() {this.state = 'suspended'; return Promise.resolve();}
    close() {closed = true; return Promise.resolve();}
    createOscillator() {tones++; return {frequency: {setValueAtTime() {}, exponentialRampToValueAtTime() {}}, connect() {}, start() {}, stop() {}, disconnect() {}};}
    createGain() {return {gain: {setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}}, connect() {}, disconnect() {}};}
  }
  try {
    globalThis.window = {AudioContext};
    globalThis.localStorage = {getItem: () => stored, setItem: (_k, value) => {stored = value;}};
    const voice = createHodamVoice(); voice.syllable('안', 1); assert.equal(tones, 1);
    voice.syllable('녕', 2); assert.equal(tones, 1); // 과도한 연속음 제한
    voice.toggle(); assert.equal(voice.muted, true); assert.equal(stored, 'true');
    voice.syllable('요', 4); assert.equal(tones, 1);
    const remembered = createHodamVoice(); assert.equal(remembered.muted, true); remembered.close();
    voice.toggle(); assert.equal(voice.muted, false); voice.close(); assert.equal(closed, true);
    voice.syllable('끝', 10); assert.equal(tones, 1);
  } finally {globalThis.window = previousWindow; globalThis.localStorage = previousStorage;}
});
