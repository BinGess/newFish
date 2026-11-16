// Gentle filtered noise, generated on the device. No audio file or network request.
export class WaterSound {
  constructor() {
    this.context = null;
    this.active = false;
  }

  async toggle() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    if (!this.context) {
      this.context = new AudioContext();
      const length = this.context.sampleRate * 6;
      const buffer = this.context.createBuffer(2, length, this.context.sampleRate);
      for (let channel = 0; channel < 2; channel++) {
        const data = buffer.getChannelData(channel);
        let last = 0;
        for (let i = 0; i < length; i++) {
          last = (last + Math.random() * .04 - .02) / 1.025;
          const ripple = .65 + .25 * Math.sin(i / this.context.sampleRate * 1.2 + channel);
          data[i] = last * ripple * 3.5;
        }
      }
      this.source = this.context.createBufferSource();
      this.source.buffer = buffer;
      this.source.loop = true;
      const filter = this.context.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 900;
      this.gain = this.context.createGain();
      this.gain.gain.value = 0;
      this.source.connect(filter); filter.connect(this.gain);
      this.gain.connect(this.context.destination);
      this.source.start();
    }
    await this.context.resume();
    this.active = !this.active;
    this.gain.gain.setTargetAtTime(this.active ? .28 : 0, this.context.currentTime, .4);
    return this.active;
  }

  suspendForBackground(hidden) {
    if (!this.context) return;
    if (hidden) this.context.suspend().catch(() => {});
    else if (this.active) this.context.resume().catch(() => {});
  }
}
