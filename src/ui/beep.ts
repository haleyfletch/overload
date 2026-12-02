/**
 * Rest-timer beep. Web only for now (Web Audio); on iOS native this becomes a local
 * notification later so it also fires in the background.
 * Browsers only allow audio after a tap, so call unlockAudio() from a press handler.
 */
type AudioCtx = {
  state: string;
  currentTime: number;
  destination: unknown;
  resume(): Promise<void>;
  createOscillator(): { frequency: { value: number }; connect(n: unknown): unknown; start(t: number): void; stop(t: number): void };
  createGain(): { gain: { setValueAtTime(v: number, t: number): void; exponentialRampToValueAtTime(v: number, t: number): void }; connect(n: unknown): unknown };
};

let ctx: AudioCtx | null = null;

export function unlockAudio(): void {
  try {
    const g = globalThis as unknown as { AudioContext?: new () => AudioCtx; webkitAudioContext?: new () => AudioCtx };
    const C = g.AudioContext ?? g.webkitAudioContext;
    if (!C) return;
    if (!ctx) ctx = new C();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    /* audio unavailable */
  }
}

export function beep(): void {
  if (!ctx) return;
  try {
    for (const t of [0, 0.25, 0.5]) {
      const o = ctx.createOscillator();
      const gain = ctx.createGain();
      o.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.18);
      o.connect(gain);
      gain.connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.2);
    }
  } catch {
    /* ignore */
  }
}
