// Small browser music engine. It makes sound with the Web Audio API.
// No audio files, no network, no library.

export interface Preset {
  name: string;
  genre: string;
  bpm: number;
  key: string;
  mood: string;
  root: number;
  scale: number[];
  wave: OscillatorType;
  bassWave: OscillatorType;
  drums: "four" | "break" | "half" | "none";
  length: number;
}

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const PENTA = [0, 3, 5, 7, 10];

function p(
  name: string,
  genre: string,
  bpm: number,
  key: string,
  mood: string,
  root: number,
  scale: number[],
  wave: OscillatorType,
  bassWave: OscillatorType,
  drums: Preset["drums"],
  length: number,
): Preset {
  return { name, genre, bpm, key, mood, root, scale, wave, bassWave, drums, length };
}

export const PRESETS: Preset[] = [
  p("Lagos Sunrise", "Afrobeats", 104, "C", "warm", 60, MAJOR, "triangle", "sine", "four", 8),
  p("Enugu Night Drive", "Afro house", 120, "A", "deep", 57, MINOR, "sawtooth", "sine", "four", 8),
  p("Onitsha Market", "Highlife", 112, "G", "bright", 55, MAJOR, "square", "triangle", "break", 8),
  p("Abuja Skyline", "Trap", 140, "F", "dark", 53, MINOR, "sawtooth", "sine", "break", 4),
  p("Calm Harbour", "Lo-fi", 82, "D", "calm", 50, PENTA, "sine", "sine", "half", 8),
  p("Morning Bell", "Ambient", 70, "E", "soft", 52, MAJOR, "sine", "triangle", "none", 8),
  p("Iron Door", "Techno", 132, "A", "hard", 45, MINOR, "square", "sawtooth", "four", 4),
  p("Palm Wine", "Reggae", 76, "C", "laid back", 48, MAJOR, "triangle", "sine", "half", 8),
  p("Red Dust", "Cinematic", 90, "D", "wide", 50, MINOR, "sawtooth", "sine", "none", 8),
  p("Market Run", "Dancehall", 100, "G", "bouncy", 55, MAJOR, "square", "triangle", "break", 8),
  p("Quiet Room", "Piano", 68, "F", "tender", 53, MAJOR, "triangle", "sine", "none", 8),
  p("Night Bus", "Synthwave", 108, "B", "retro", 59, MINOR, "sawtooth", "square", "four", 8),
  p("Small Town", "Country", 96, "G", "open", 55, MAJOR, "triangle", "sine", "half", 8),
  p("Blue Water", "Deep house", 122, "A", "smooth", 45, MINOR, "sine", "sine", "four", 8),
  p("Fast Lane", "Drum & bass", 168, "E", "sharp", 52, MINOR, "sawtooth", "sine", "break", 4),
  p("Sunday Choir", "Gospel", 88, "C", "lift", 48, MAJOR, "triangle", "triangle", "half", 8),
  p("Old Radio", "Jazz", 92, "F", "smooth", 53, MAJOR, "sine", "sine", "half", 8),
  p("Stone City", "Hip hop", 86, "D", "heavy", 50, MINOR, "square", "sine", "break", 4),
  p("Sunset Drive", "Pop", 116, "A", "happy", 57, MAJOR, "triangle", "triangle", "four", 8),
];

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

interface Player {
  ctx: AudioContext;
  master: GainNode;
  timer: number | null;
  step: number;
  nodes: Set<AudioScheduledSourceNode>;
}

let player: Player | null = null;

export function isPlaying(): boolean {
  return player !== null;
}

function stopPlayer(): void {
  if (!player) return;
  if (player.timer !== null) window.clearInterval(player.timer);
  player.nodes.forEach((n) => {
    try {
      n.stop();
    } catch {
      // The node already stopped.
    }
  });
  player.nodes.clear();
  void player.ctx.close().catch(() => undefined);
  player = null;
}

export function stopMusic(): void {
  stopPlayer();
}

/** Play a preset for a number of bars. onEnd fires when the loop stops. */
export function playPreset(preset: Preset, volume: number, onEnd: () => void): void {
  stopPlayer();
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) {
    onEnd();
    return;
  }
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.value = Math.max(0.02, Math.min(0.6, volume));
  master.connect(ctx.destination);

  const pl: Player = { ctx, master, timer: null, step: 0, nodes: new Set() };
  player = pl;

  const beat = 60 / preset.bpm;
  const stepTime = beat / 4;
  const steps = 16 * preset.length;

  function tone(freq: number, at: number, dur: number, wave: OscillatorType, gain: number, cutoff?: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    if (cutoff) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = cutoff;
      osc.connect(f);
      f.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.05);
    pl.nodes.add(osc);
    osc.onended = () => pl.nodes.delete(osc);
  }

  function drum(kind: "kick" | "snare" | "hat", at: number): void {
    if (kind === "kick") {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.setValueAtTime(140, at);
      osc.frequency.exponentialRampToValueAtTime(48, at + 0.14);
      g.gain.setValueAtTime(0.5, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
      osc.connect(g);
      g.connect(master);
      osc.start(at);
      osc.stop(at + 0.24);
      pl.nodes.add(osc);
      osc.onended = () => pl.nodes.delete(osc);
      return;
    }
    const len = kind === "snare" ? 0.16 : 0.04;
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = kind === "snare" ? 0.22 : 0.09;
    const f = ctx.createBiquadFilter();
    f.type = kind === "snare" ? "bandpass" : "highpass";
    f.frequency.value = kind === "snare" ? 1800 : 7000;
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(at);
    pl.nodes.add(src);
    src.onended = () => pl.nodes.delete(src);
  }

  function scheduleStep(i: number): void {
    const at = ctx.currentTime + 0.06;
    const s = i % 16;
    const bar = Math.floor(i / 16);
    const chordRoot = preset.root + preset.scale[(bar * 2) % preset.scale.length] - 12;

    if (s % 4 === 0) tone(midi(chordRoot), at, beat * 1.6, preset.bassWave, 0.16, 700);
    if (s % 8 === 0) tone(midi(preset.root + preset.scale[(bar * 2) % preset.scale.length]), at, beat * 3.2, "sine", 0.06);

    const arpIndex = [0, 2, 4, 2, 5, 4, 2, 0][s % 8];
    const note = preset.root + 12 + preset.scale[arpIndex % preset.scale.length];
    if (s % 2 === 0 || preset.genre === "Techno" || preset.genre === "Drum & bass") {
      tone(midi(note), at, stepTime * 1.7, preset.wave, 0.07, 2600);
    }

    if (preset.drums !== "none") {
      const four = preset.drums === "four";
      const brk = preset.drums === "break";
      if (s % 4 === 0) drum("kick", at);
      if (brk && (s === 6 || s === 14)) drum("snare", at);
      if (!brk && s === 4) drum("snare", at);
      if (four ? s % 2 === 0 : s % 4 === 2) drum("hat", at);
    }
  }

  scheduleStep(0);
  pl.timer = window.setInterval(() => {
    pl.step += 1;
    if (pl.step >= steps) {
      stopPlayer();
      onEnd();
      return;
    }
    scheduleStep(pl.step);
  }, stepTime * 1000);
}

export function presetByName(name: string): Preset {
  return PRESETS.find((p) => p.name === name) ?? PRESETS[0];
}
