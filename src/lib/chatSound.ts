type SoundWindow = Pick<Window, "addEventListener" | "removeEventListener"> & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
  Audio: typeof Audio;
};

/** One engine per page. Playback still respects browser autoplay and device mute settings. */
export function createChatSound(host: SoundWindow) {
  let ctx: AudioContext | null = null;
  let audio: HTMLAudioElement | null = null;
  let unlocked = false;
  let last = -Infinity;
  let pending = false;

  const bounded = (operation: Promise<void>) => new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Audio playback timed out")), 1000);
    operation.then(() => { clearTimeout(timer); resolve(); }, error => { clearTimeout(timer); reject(error); });
  });
  const resume = async () => {
    if (ctx && ctx.state !== "running" && ctx.state !== "closed") await bounded(ctx.resume());
  };
  const recover = () => { if (unlocked) void resume().catch(() => {}); };
  const unlock = () => {
    unlocked = true;
    try {
      const AC = host.AudioContext ?? host.webkitAudioContext;
      if (AC && (!ctx || ctx.state === "closed")) ctx = new AC();
      // iOS requires a source to be started during the gesture, not just resume().
      if (ctx) {
        void resume().catch(() => {});
        const source = ctx.createBufferSource();
        source.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        source.connect(ctx.destination);
        source.start();
      }
    } catch { ctx = null; }
    try {
      if (!audio) {
        audio = new host.Audio("/sounds/chat-notification.wav");
        audio.preload = "auto";
        // Prime the HTML audio fallback within the same user gesture, silently.
        audio.muted = true;
        const primed = audio;
        void bounded(primed.play()).then(() => {
          primed.pause();
          primed.currentTime = 0;
          primed.muted = false;
        }).catch(() => { primed.muted = false; });
      }
    } catch { audio = null; }
  };

  return {
    arm() {
      const gestures = ["pointerdown", "touchend", "click", "keydown"] as const;
      gestures.forEach(event => host.addEventListener(event, unlock, { passive: true }));
      host.addEventListener("pageshow", recover);
      host.addEventListener("focus", recover);
      return () => {
        gestures.forEach(event => host.removeEventListener(event, unlock));
        host.removeEventListener("pageshow", recover);
        host.removeEventListener("focus", recover);
      };
    },
    async play(now = Date.now()) {
      if (!unlocked || pending || now - last < 1500) return false;
      pending = true;
      try {
        try {
          await resume();
          if (!ctx || ctx.state !== "running") throw new Error("Audio context unavailable");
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
        } catch {
          if (!audio) return false;
          audio.muted = false;
          audio.currentTime = 0;
          await bounded(audio.play());
        }
        last = now;
        return true;
      } catch {
        // Autoplay denial must never break incoming chat or produce an unhandled rejection.
        return false;
      } finally { pending = false; }
    },
  };
}

let engine: ReturnType<typeof createChatSound> | undefined;
const sound = () => engine ??= createChatSound(window);
export const armChatSound = () => sound().arm();
export const playChatSound = (now = Date.now()) => sound().play(now);
