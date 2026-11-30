// Optional Web Audio UI cues, strictly gated by user preference in SQLite settings.
let audioCtx: AudioContext | null = null;

export function playUiSound(
  kind: 'tab' | 'close' | 'complete' | 'notice',
  enabled: boolean
): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const now = audioCtx.currentTime;

    const freqMap: Record<typeof kind, [number, number, number]> = {
      tab: [520, 660, 0.06],
      close: [420, 280, 0.05],
      complete: [580, 880, 0.08],
      notice: [460, 520, 0.06],
    };
    const [startF, endF, duration] = freqMap[kind];

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(endF, now + duration);

    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  } catch {
    // Ignore audio context errors when autoplay policy restricts
  }
}
