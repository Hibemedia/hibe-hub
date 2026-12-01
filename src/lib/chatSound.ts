/** Soft two-tone chime for a new chat message, generated in the browser (no audio file). */
let ctx: AudioContext | null = null;
let last = 0;

/** Browsers only allow sound after the user has clicked or typed once; call this early. */
export function armChatSound() {
  const unlock = () => {
    try {
      const AC = window.AudioContext ?? (window as any).webkitAudioContext;
      if (!AC) return;
      ctx ??= new AC();
      if (ctx.state === "suspended") void ctx.resume();
    } catch { /* no sound available */ }
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
  return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
}

/** At most one chime per 1.5 s, so a burst of messages does not rattle. */
export function playChatSound(now = Date.now()) {
  if (!ctx || ctx.state !== "running" || now - last < 1500) return false;
  last = now;
  const t = ctx.currentTime;
  for (const [freq, at] of [[880, 0], [1174.66, 0.12]] as const) {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = "sine"; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t + at);
    gain.gain.exponentialRampToValueAtTime(0.12, t + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t + at); osc.stop(t + at + 0.4);
  }
  return true;
}
