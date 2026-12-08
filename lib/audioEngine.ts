'use client';

export interface VisemeSample {
  open: number; // Jaw opening (aa)
  round: number; // Lip rounding (oh / ou)
  wide: number; // Lip stretch (ee / ih)
}

/**
 * Web Audio playback engine with real-time FFT spectral lip-sync analysis
 * and instant interruption support (PRD F5 & F7).
 */
export class CompanionAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private playing = false;
  private onEndCallback: (() => void) | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.55;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public async playBase64Wav(
    base64Audio: string,
    onStart?: () => void,
    onEnd?: () => void
  ): Promise<void> {
    this.interrupt();

    const ctx = this.ensureContext();
    const binary = window.atob(base64Audio);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    const audioBuffer = await ctx.decodeAudioData(bytes.buffer.slice(0));
    const src = ctx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(this.analyser!);

    this.source = src;
    this.playing = true;
    this.onEndCallback = onEnd ?? null;

    src.onended = () => {
      if (this.source === src) {
        this.playing = false;
        this.source = null;
        const cb = this.onEndCallback;
        this.onEndCallback = null;
        cb?.();
      }
    };

    onStart?.();
    src.start(0);
  }

  public interrupt(): void {
    if (this.source) {
      try {
        this.source.onended = null;
        this.source.stop();
        this.source.disconnect();
      } catch {
        // already stopped
      }
      this.source = null;
    }
    if (this.playing) {
      this.playing = false;
      const cb = this.onEndCallback;
      this.onEndCallback = null;
      cb?.();
    }
  }

  /**
   * Computes real-time lip-sync viseme weights from audio frequency bands:
   * - Low-mid speech formants (300–1200 Hz) drive open jaw ('aa')
   * - Low resonant vowels (200–600 Hz) drive rounding ('oh')
   * - Upper formants (1500–3500 Hz) drive horizontal stretch ('ee')
   */
  public getVisemeSample(): VisemeSample {
    if (!this.playing || !this.analyser || !this.freqData) {
      return { open: 0, round: 0, wide: 0 };
    }

    this.analyser.getByteFrequencyData(this.freqData);
    const bins = this.freqData;

    // At 48kHz / 256 FFT, each bin ≈ 187Hz
    const low = (bins[1] + bins[2] + bins[3]) / (3 * 255);
    const mid = (bins[3] + bins[4] + bins[5] + bins[6] + bins[7]) / (5 * 255);
    const high = (bins[8] + bins[9] + bins[10] + bins[11] + bins[12]) / (5 * 255);

    const energy = low * 0.35 + mid * 0.5 + high * 0.15;
    if (energy < 0.04) {
      return { open: 0, round: 0, wide: 0 };
    }

    const open = Math.min(1, Math.max(0, (energy - 0.03) * 2.15));
    const round = Math.min(1, Math.max(0, low * 1.45 - high * 0.5));
    const wide = Math.min(1, Math.max(0, high * 1.75 - low * 0.35));

    return { open, round, wide };
  }

  public dispose(): void {
    this.interrupt();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
