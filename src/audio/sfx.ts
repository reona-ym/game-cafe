let audioCtx: AudioContext | null = null;
let isMuted = false;

export function setSfxMuted(muted: boolean): void {
  isMuted = muted;
}

export function getSfxMuted(): boolean {
  return isMuted;
}

function getCtx(): AudioContext | null {
  if (isMuted || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  peakGain = 0.08,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + startOffsetSec;

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

export function playTap(): void {
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 560, 0, 0.045, 'triangle', 0.045);
}

export function playSuccess(): void {
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 587.33, 0, 0.14, 'triangle', 0.08); // D5
  playTone(ctx, 880, 0.09, 0.24, 'triangle', 0.09); // A5
}

export function playError(): void {
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 210, 0, 0.12, 'sawtooth', 0.06);
  playTone(ctx, 165, 0.11, 0.16, 'sawtooth', 0.06);
}

export function playTurnAway(): void {
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 440, 0, 0.1, 'sine', 0.05);
  playTone(ctx, 392, 0.08, 0.14, 'sine', 0.04);
}

export function playClosingBell(): void {
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 659.25, 0, 0.22, 'triangle', 0.08); // E5
  playTone(ctx, 783.99, 0.18, 0.22, 'triangle', 0.08); // G5
  playTone(ctx, 1046.5, 0.36, 0.45, 'triangle', 0.09); // C6
}
