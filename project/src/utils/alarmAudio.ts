// Web Audio API Emergency Alert System (EAS) attention dual-tone synthesizer
// 853 Hz + 960 Hz pulsed tone — requires explicit user gesture to activate.

class EmergencyAlarmEngine {
  private ctx: AudioContext | null = null;
  private intervalId: number | null = null;
  private activeNodes: AudioNode[] = [];
  private playing = false;

  private playPulse() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const duration = 0.65;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.04);
    gain.gain.setValueAtTime(0.16, now + duration - 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    gain.connect(this.ctx.destination);

    // Classic EAS dual-tone frequencies (853 Hz + 960 Hz)
    const freqs = [853, 960];
    freqs.forEach((freq) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, now);

      osc.connect(filter);
      filter.connect(gain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
      this.activeNodes.push(osc, filter);
    });

    this.activeNodes.push(gain);
  }

  start(): boolean {
    if (this.playing) return true;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return false;

    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.playing = true;
    this.playPulse();
    this.intervalId = window.setInterval(() => {
      if (this.playing) this.playPulse();
    }, 950);
    return true;
  }

  stop() {
    this.playing = false;
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.activeNodes.forEach((n) => {
      try {
        n.disconnect();
      } catch {
        // ignore already disconnected nodes
      }
    });
    this.activeNodes = [];
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  isPlaying(): boolean {
    return this.playing;
  }
}

export const emergencyAlarm = new EmergencyAlarmEngine();
