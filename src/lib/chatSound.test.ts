// @ts-ignore bun types not installed in app tsconfig
import { describe, expect, it } from "bun:test";
import { createChatSound } from "./chatSound";

function setup(legacy = false, noContext = false) {
  const events = new EventTarget();
  const state = { resumes: 0, sources: 0, tones: 0, plays: 0, blocked: false, resumeStalled: false, playbackStalled: false };
  class FakeContext {
    state = "suspended";
    sampleRate = 44100;
    currentTime = 0;
    destination = {};
    async resume() {
      state.resumes++;
      if (state.resumeStalled) await new Promise<void>(() => {});
      this.state = "running";
    }
    createBuffer() { return {}; }
    createBufferSource() { return { connect() {}, start() { state.sources++; } }; }
    createOscillator() {
      return { frequency: {}, connect: () => ({ connect() {} }), start() { state.tones++; }, stop() {} };
    }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} } }; }
  }
  class FakeAudio {
    muted = false;
    currentTime = 0;
    async play() {
      if (state.blocked) throw new Error("NotAllowedError");
      if (state.playbackStalled) await new Promise<void>(() => {});
      state.plays++;
    }
    pause() {}
  }
  const host = {
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    Audio: FakeAudio as unknown as typeof Audio,
    ...(!noContext ? { [legacy ? "webkitAudioContext" : "AudioContext"]: FakeContext } : {}),
  } as Parameters<typeof createChatSound>[0];
  const engine = createChatSound(host);
  const cleanup = engine.arm();
  return { engine, events, state, cleanup };
}

describe("chat sound browser compatibility", () => {
  it("does not play before a user gesture", async () => {
    const { engine, state } = setup();
    expect(await engine.play(2000)).toBe(false);
    expect(state.tones).toBe(0);
  });
  for (const gesture of ["pointerdown", "touchend", "click", "keydown"]) {
    it(`unlocks on ${gesture} and produces both chime tones`, async () => {
      const { engine, events, state } = setup();
      events.dispatchEvent(new Event(gesture));
      expect(await engine.play(2000)).toBe(true);
      expect(state.sources).toBe(1);
      expect(state.tones).toBe(2);
    });
  }
  it("supports the legacy Safari constructor", async () => {
    const { engine, events, state } = setup(true);
    events.dispatchEvent(new Event("touchend"));
    expect(await engine.play(2000)).toBe(true);
    expect(state.tones).toBe(2);
  });
  it("uses HTML audio when Web Audio is unavailable", async () => {
    const { engine, events, state } = setup(false, true);
    events.dispatchEvent(new Event("click"));
    await Promise.resolve();
    expect(await engine.play(2000)).toBe(true);
    expect(state.plays).toBe(2);
  });
  it("handles autoplay rejection without throwing and allows retry", async () => {
    const { engine, events, state } = setup(false, true);
    events.dispatchEvent(new Event("click"));
    await Promise.resolve();
    state.blocked = true;
    expect(await engine.play(2000)).toBe(false);
    state.blocked = false;
    expect(await engine.play(2000)).toBe(true);
  });
  it("limits bursts to one chime per 1500 milliseconds", async () => {
    const { engine, events, state } = setup();
    events.dispatchEvent(new Event("click"));
    expect(await engine.play(2000)).toBe(true);
    expect(await engine.play(3499)).toBe(false);
    expect(await engine.play(3500)).toBe(true);
    expect(state.tones).toBe(4);
  });
  it("removes activation listeners on cleanup", () => {
    const { events, state, cleanup } = setup();
    cleanup();
    events.dispatchEvent(new Event("click"));
    expect(state.sources).toBe(0);
  });
  it("falls back when the browser never resolves resume", async () => {
    const { engine, events, state } = setup();
    state.resumeStalled = true;
    events.dispatchEvent(new Event("click"));
    expect(await engine.play(2000)).toBe(true);
    expect(state.tones).toBe(0);
    expect(state.plays).toBe(2);
  });
  it("allows future sounds after a stalled fallback", async () => {
    const { engine, events, state } = setup(false, true);
    events.dispatchEvent(new Event("click"));
    await new Promise(resolve => setTimeout(resolve, 0));
    state.playbackStalled = true;
    expect(await engine.play(2000)).toBe(false);
    state.playbackStalled = false;
    expect(await engine.play(2000)).toBe(true);
  });
});