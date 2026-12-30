// Caixinha de música: melodias em domínio público, tocadas por síntese.
// Cada nota é [nome, duração em tempos]; "-" é pausa.
const seq = (text) => text.trim().split(/\s+/).map((token) => { const [note, beats] = token.split(':'); return [note, Number(beats)]; });

const SILENT_A = 'G4:1.5 A4:.5 G4:1 E4:3';
const SILENT_B = 'A4:2 A4:1 C5:1.5 B4:.5 A4:1';
const JINGLE = 'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5';

export const SONGS = [
  {
    name: 'Noite Feliz', bar: 3, bpm: 104,
    notes: seq(`${SILENT_A} ${SILENT_A} D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 ${SILENT_B} ${SILENT_A} ${SILENT_B} ${SILENT_A}
      D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 C4:3 -:3`),
    chords: 'C C C C G G C C F F C C F F C C G G C C C G C C'.split(' '),
  },
  {
    name: 'Bate o Sino', bar: 4, bpm: 176,
    notes: seq(`${JINGLE} E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 ${JINGLE} G4:1 G4:1 F4:1 D4:1 C4:4`),
    chords: 'C C C C F C G G C C C C F C G C'.split(' '),
  },
];

const CHORDS = { C: ['C3', 'G3', 'E4'], F: ['F3', 'C4', 'A3'], G: ['G3', 'D4', 'B3'] };
const SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const noteToHz = (name) => 440 * 2 ** ((12 * (Number(name[1]) + 1) + SEMITONES[name[0]] - 69) / 12);

/** Lista ordenada de { beat, hz, level } para uma volta completa da música. */
export function timeline(song) {
  const events = [];
  let beat = 0;
  for (const [note, beats] of song.notes) {
    if (note !== '-') events.push({ beat, hz: noteToHz(note) * 2, level: 1 });
    beat += beats;
  }
  song.chords.forEach((chord, bar) => CHORDS[chord].forEach((note, i) => {
    events.push({ beat: bar * song.bar + i * (song.bar === 3 ? 1 : i === 2 ? 1.5 : 1), hz: noteToHz(note) * 2, level: 0.32 });
  }));
  return { events: events.sort((a, b) => a.beat - b.beat), beats: beat };
}

const WIND_SECONDS = 48;

export class MusicBox {
  constructor() { this.tension = 0; this.onStop = null; }
  get playing() { return this.tension > 0; }
  /** Velocidade atual: constante com corda, cai no fim. */
  get speed() { return this.playing ? Math.min(1, 0.32 + this.tension * 2.6) : 0; }

  async unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const { ctx } = this;
      this.out = ctx.createGain();
      this.out.gain.value = 0.5;
      const limiter = ctx.createDynamicsCompressor();
      this.out.connect(limiter).connect(ctx.destination);
      const echo = ctx.createDelay(1);
      echo.delayTime.value = 0.19;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.28;
      const wet = ctx.createGain();
      wet.gain.value = 0.3;
      this.out.connect(echo).connect(feedback).connect(echo);
      echo.connect(wet).connect(limiter);
    }
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  async wind(song) {
    await this.unlock();
    this.load(song);
    this.tension = 1;
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 25);
  }

  load(song) {
    this.song = song;
    this.track = timeline(song);
    this.index = 0;
    this.beat = -0.5;
    this.last = this.ctx?.currentTime ?? 0;
  }

  stop() {
    clearInterval(this.timer);
    this.tension = 0;
    this.onStop?.();
  }

  tick() {
    const now = this.ctx.currentTime;
    const dt = Math.min(0.25, now - this.last);
    this.last = now;
    this.tension -= dt / WIND_SECONDS;
    if (this.tension <= 0) return this.stop();
    const rate = (this.song.bpm / 60) * this.speed;
    this.beat += dt * rate;
    const { events, beats } = this.track;
    // Agenda um pouco adiante, no relógio de áudio, para o ritmo não depender do timer.
    while (this.index < events.length && events[this.index].beat <= this.beat + 0.1 * rate) {
      const e = events[this.index++];
      this.pluck(e.hz, now + Math.max(0, (e.beat - this.beat) / rate) + 0.01, e.level);
    }
    if (this.beat >= beats) { this.beat -= beats; this.index = 0; }
  }

  pluck(hz, t, level) {
    for (const [ratio, gain, decay] of [[1, 0.3, 1.5], [2.01, 0.09, 0.7], [5.4, 0.05, 0.18]]) {
      const osc = this.ctx.createOscillator();
      const amp = this.ctx.createGain();
      osc.frequency.value = hz * ratio;
      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.linearRampToValueAtTime(gain * level, t + 0.003);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc.connect(amp).connect(this.out);
      osc.start(t);
      osc.stop(t + decay + 0.02);
    }
  }
}
