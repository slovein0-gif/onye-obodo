import { useEffect, useRef, useState } from "react";
import { PRESETS, isPlaying, playPreset, presetByName, stopMusic, type Preset } from "./music";
import { timeLabel, uid, type Project, type Track } from "./store";
import { Badge, Caption, copyText, download } from "./ui";

/* ------------------------------ Music Studio ----------------------------- */

export function MusicStudio(props: { onSave: (t: Track) => void }) {
  const { onSave } = props;
  const [index, setIndex] = useState(0);
  const [volume, setVolume] = useState(0.25);
  const [playing, setPlaying] = useState(false);
  const preset: Preset = PRESETS[index];

  useEffect(() => () => stopMusic(), []);

  function toggle() {
    if (playing) {
      stopMusic();
      setPlaying(false);
      return;
    }
    setPlaying(true);
    playPreset(preset, volume, () => setPlaying(false));
  }

  return (
    <div className="stack">
      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h2>AI Music Studio</h2>
            <Badge tone="muted">{PRESETS.length} presets</Badge>
          </div>
          <p className="muted">
            Pick a preset and play. The sound is made live in your browser with the Web Audio API. No files are downloaded
            and no account is needed.
          </p>
          <label className="field">
            <span>Preset</span>
            <select value={index} onChange={(e) => { stopMusic(); setPlaying(false); setIndex(Number(e.target.value)); }}>
              {PRESETS.map((p, i) => <option key={p.name} value={i}>{p.name} — {p.genre}</option>)}
            </select>
          </label>
          <div className="preset-grid">
            <div><span className="muted small">Genre</span><strong>{preset.genre}</strong></div>
            <div><span className="muted small">Tempo</span><strong>{preset.bpm} BPM</strong></div>
            <div><span className="muted small">Key</span><strong>{preset.key}</strong></div>
            <div><span className="muted small">Mood</span><strong>{preset.mood}</strong></div>
          </div>
          <label className="field">
            <span>Volume {Math.round(volume * 100)}%</span>
            <input type="range" min={5} max={60} value={Math.round(volume * 100)} onChange={(e) => setVolume(Number(e.target.value) / 100)} />
          </label>
          <div className="row">
            <button className="btn primary grow" onClick={toggle}>{playing ? "Stop" : "Play"}</button>
            <button
              className="btn"
              disabled={playing}
              onClick={() => {
                onSave({
                  id: uid(),
                  name: preset.name,
                  preset: preset.name,
                  bpm: preset.bpm,
                  key: preset.key,
                  mood: preset.mood,
                  at: Date.now(),
                });
              }}
            >
              Save to library
            </button>
          </div>
          <Caption>Saved tracks store the preset and its settings. They replay live, so the library stays small.</Caption>
        </section>

        <section className="card">
          <div className="card-head"><h2>Sound map</h2></div>
          <div className="keys-row">
            {preset.scale.map((s, i) => (
              <div key={i} className="key"><span>{preset.key}{s}</span></div>
            ))}
          </div>
          <p className="muted small">
            The studio mixes a bass line, a chord pad, a lead arpeggio and drums. The scale notes above are the ones it plays.
          </p>
          <ul className="plain-list">
            <li><div><strong>Engine</strong><small>Web Audio oscillators and noise</small></div><Badge tone="pos">Local</Badge></li>
            <li><div><strong>Data use</strong><small>None</small></div><Badge tone="pos">Zero</Badge></li>
            <li><div><strong>Files</strong><small>No audio file is stored</small></div><Badge tone="muted">Small</Badge></li>
          </ul>
        </section>
      </div>
    </div>
  );
}

/* ------------------------------ Music Library ---------------------------- */

export function MusicLibrary(props: { tracks: Track[]; onDelete: (id: string) => void }) {
  const { tracks, onDelete } = props;
  const [playingId, setPlayingId] = useState<string | null>(null);

  useEffect(() => () => stopMusic(), []);

  function play(t: Track) {
    if (playingId === t.id) {
      stopMusic();
      setPlayingId(null);
      return;
    }
    setPlayingId(t.id);
    playPreset(presetByName(t.preset), 0.25, () => setPlayingId(null));
  }

  return (
    <section className="card">
      <div className="card-head"><h2>My Music Library</h2><Badge tone="muted">{tracks.length} tracks</Badge></div>
      {tracks.length === 0 ? (
        <p className="empty">No track saved yet. Open the Music Studio, pick a preset and save it.</p>
      ) : (
        <div className="mini-table">
          {tracks.map((t) => (
            <div key={t.id} className="mini-row">
              <div>
                <strong>{t.name}</strong>
                <small>{t.preset} · {t.bpm} BPM · key {t.key} · {t.mood} · {timeLabel(t.at)}</small>
              </div>
              <div className="row">
                <button className="btn small" onClick={() => play(t)}>
                  {playingId === t.id && isPlaying() ? "Stop" : "Play"}
                </button>
                <button className="link danger-text" onClick={() => onDelete(t.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ------------------------------ Media Desk ------------------------------- */

const LANGS = [
  { code: "en", name: "English", sample: "Read the market, not the noise." },
  { code: "ig", name: "Igbo", sample: "Gụọ ahịa, ọ bụghị mkpọtụ." },
  { code: "fr", name: "French", sample: "Lisez le marché, pas le bruit." },
  { code: "es", name: "Spanish", sample: "Lee el mercado, no el ruido." },
  { code: "pt", name: "Portuguese", sample: "Leia o mercado, não o ruído." },
];

export function MediaDesk(props: { onSave: (p: Project) => void }) {
  const { onSave } = props;
  const [lang, setLang] = useState("en");
  const [tone, setTone] = useState("friendly");
  const [text, setText] = useState("Stay calm. Risk 1% per trade. Always use a Stop Loss.");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const limits: Record<string, number> = { X: 280, Instagram: 2200, LinkedIn: 3000, Facebook: 63206 };

  async function translate() {
    const target = LANGS.find((l) => l.code === lang);
    if (!target || lang === "en") {
      setNote("Pick a language other than English to translate.");
      return;
    }
    setBusy(true);
    setNote(null);
    try {
      const sres = await fetch("/api/nexa/status");
      const status = (await sres.json().catch(() => null)) as { configured?: boolean } | null;
      if (!status?.configured) {
        setNote("The AI engine is not connected. Write your text in the language you want, or connect a key in NEXA AI Chat to translate.");
        setBusy(false);
        return;
      }
      const res = await fetch("/api/nexa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            {
              role: "user",
              content: `Translate this social media text to ${target.name}. Tone: ${tone}. Reply with the translation only, no notes.\n\n${text}`,
            },
          ],
        }),
      });
      const data = (await res.json().catch(() => null)) as { reply?: string; error?: string } | null;
      if (!res.ok || !data?.reply) {
        setNote(data?.error ?? `The engine answered with status ${res.status}.`);
      } else {
        setText(data.reply.trim());
        setNote(`Translated to ${target.name}. Check it before you post.`);
      }
    } catch {
      setNote("Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid-2">
      <section className="card">
        <div className="card-head"><h2>5-Language Media Desk</h2><Badge tone="muted">5 languages</Badge></div>
        <div className="row wrap">
          {LANGS.map((l) => (
            <button key={l.code} className={`chip${lang === l.code ? " on" : ""}`} onClick={() => setLang(l.code)}>{l.name}</button>
          ))}
        </div>
        <label className="field">
          <span>Tone</span>
          <select value={tone} onChange={(e) => setTone(e.target.value)}>
            <option value="friendly">Friendly</option>
            <option value="professional">Professional</option>
            <option value="short">Short and direct</option>
          </select>
        </label>
        <label className="field">
          <span>Your post</span>
          <textarea className="area" rows={6} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="counts">
          {Object.entries(limits).map(([net, max]) => (
            <span key={net} className={text.length > max ? "tone-neg" : "muted"}>{net} {text.length}/{max}</span>
          ))}
        </div>
        <div className="row">
          <button className="btn primary" disabled={busy} onClick={() => void translate()}>
            {busy ? "Translating…" : "Translate with AI"}
          </button>
          <button
            className="btn ghost"
            onClick={async () => {
              const ok = await copyText(text);
              setCopied(ok);
              setTimeout(() => setCopied(false), 1800);
            }}
          >
            {copied ? "Copied" : "Copy text"}
          </button>
          <button className="btn ghost" onClick={() => onSave({ id: uid(), name: `Media post (${lang})`, kind: "script", body: text, at: Date.now() })}>
            Save to files
          </button>
        </div>
        {note ? <p className="muted small">{note}</p> : null}
        <Caption>Translation needs the AI engine. Without a key you can still write and copy in any language.</Caption>
      </section>

      <section className="card">
        <div className="card-head"><h2>Language notes</h2></div>
        <ul className="plain-list">
          {LANGS.map((l) => (
            <li key={l.code}><div><strong>{l.name}</strong><small>{l.sample}</small></div><Badge tone="muted">{l.code}</Badge></li>
          ))}
        </ul>
        <p className="notice">Keep money words simple. Bad translation can change the meaning of a risk warning.</p>
      </section>
    </div>
  );
}

/* ------------------------------- Cover Art ------------------------------- */

const ART_SIZES = [
  { name: "Square 1:1", w: 1080, h: 1080 },
  { name: "Story 9:16", w: 1080, h: 1920 },
  { name: "Wide 16:9", w: 1920, h: 1080 },
];

export function CoverArt(props: { onSave: (p: Project) => void }) {
  const { onSave } = props;
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [title, setTitle] = useState("ONYE OBODO");
  const [sub, setSub] = useState("Trade safe. Risk small.");
  const [style, setStyle] = useState(0);
  const [size, setSize] = useState(0);
  const [dataUrl, setDataUrl] = useState("");

  const dims = ART_SIZES[size];

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    c.width = dims.w;
    c.height = dims.h;
    const g = c.getContext("2d");
    if (!g) return;
    const palettes = [
      ["#0b1220", "#1d3b6b", "#f5b027"],
      ["#1a0b2e", "#5b1e6b", "#ff8fa3"],
      ["#04141a", "#0e5b52", "#7cf7c4"],
      ["#1a0b0b", "#6b1f1f", "#ffd166"],
    ];
    const [a, b, accent] = palettes[style % palettes.length];
    const grad = g.createLinearGradient(0, 0, dims.w, dims.h);
    grad.addColorStop(0, a);
    grad.addColorStop(1, b);
    g.fillStyle = grad;
    g.fillRect(0, 0, dims.w, dims.h);

    g.globalAlpha = 0.25;
    for (let i = 0; i < 22; i++) {
      g.beginPath();
      g.arc((i * 137) % dims.w, (i * 211) % dims.h, 40 + ((i * 29) % 160), 0, Math.PI * 2);
      g.fillStyle = i % 3 === 0 ? accent : "#ffffff";
      g.fill();
    }
    g.globalAlpha = 1;

    g.strokeStyle = accent;
    g.lineWidth = Math.max(4, dims.w * 0.006);
    g.strokeRect(dims.w * 0.06, dims.h * 0.06, dims.w * 0.88, dims.h * 0.88);

    const big = Math.round(dims.w * 0.085);
    g.fillStyle = "#ffffff";
    g.font = `700 ${big}px system-ui, sans-serif`;
    g.textAlign = "center";
    const lines = title.toUpperCase().split(" ").slice(0, 4);
    lines.forEach((line, i) => {
      g.fillText(line, dims.w / 2, dims.h / 2 - (lines.length - 1) * big * 0.6 + i * big * 1.15, dims.w * 0.84);
    });
    g.fillStyle = accent;
    g.font = `500 ${Math.round(big * 0.4)}px system-ui, sans-serif`;
    g.fillText(sub, dims.w / 2, dims.h * 0.72, dims.w * 0.8);
    g.fillStyle = "#ffffff";
    g.globalAlpha = 0.7;
    g.font = `600 ${Math.round(big * 0.26)}px system-ui, sans-serif`;
    g.fillText("FOREX · AI · RISK", dims.w / 2, dims.h * 0.88);
    g.globalAlpha = 1;

    setDataUrl(c.toDataURL("image/png"));
  }, [title, sub, style, size, dims.h, dims.w]);

  return (
    <div className="grid-2">
      <section className="card">
        <div className="card-head"><h2>Image & Cover Art</h2><Badge tone="muted">Canvas</Badge></div>
        <label className="field"><span>Title</span><input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="field"><span>Subtitle</span><input value={sub} onChange={(e) => setSub(e.target.value)} /></label>
        <div className="row wrap">
          {ART_SIZES.map((s, i) => (
            <button key={s.name} className={`chip${size === i ? " on" : ""}`} onClick={() => setSize(i)}>{s.name}</button>
          ))}
        </div>
        <div className="row wrap">
          {[0, 1, 2, 3].map((i) => (
            <button key={i} className={`chip${style === i ? " on" : ""}`} onClick={() => setStyle(i)}>Colour {i + 1}</button>
          ))}
        </div>
        <div className="row">
          <a className="btn primary" href={dataUrl} download="onye-obodo-art.png">Download PNG</a>
          <button className="btn ghost" onClick={() => onSave({ id: uid(), name: title || "Cover art", kind: "art", body: dataUrl.slice(0, 200), at: Date.now() })}>
            Save to files
          </button>
        </div>
        <Caption>The art is drawn on your device at full size. Nothing is uploaded.</Caption>
      </section>
      <section className="card">
        <div className="card-head"><h2>Preview</h2><Badge tone="muted">{dims.w} × {dims.h}</Badge></div>
        <canvas ref={canvas} className="art-canvas" />
      </section>
    </div>
  );
}

/* ------------------------------- Storyboard ------------------------------ */

interface Scene {
  id: string;
  shot: string;
  text: string;
  seconds: number;
}

export function Storyboard(props: { onSave: (p: Project) => void }) {
  const { onSave } = props;
  const [scenes, setScenes] = useState<Scene[]>([
    { id: uid(), shot: "Wide shot", text: "Open on the trading desk at sunrise.", seconds: 3 },
    { id: uid(), shot: "Close up", text: "One rule: a Stop Loss on every trade.", seconds: 4 },
  ]);

  const total = scenes.reduce((a, s) => a + (Number(s.seconds) || 0), 0);

  function move(i: number, dir: -1 | 1) {
    const next = [...scenes];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    setScenes(next);
  }

  function script(): string {
    return scenes
      .map((s, i) => `SCENE ${i + 1} (${s.seconds}s) - ${s.shot}\n${s.text}`)
      .join("\n\n") + `\n\nTotal: ${total}s`;
  }

  return (
    <div className="stack">
      <section className="card">
        <div className="card-head"><h2>Video Storyboard</h2><Badge tone="muted">{total}s total</Badge></div>
        <p className="muted">Plan the shots, then export the script. This is a plan, not a video file.</p>
        <div className="stack">
          {scenes.map((s, i) => (
            <div key={s.id} className="scene">
              <div className="row">
                <strong className="grow">Scene {i + 1}</strong>
                <button className="btn ghost small" onClick={() => move(i, -1)} disabled={i === 0}>Up</button>
                <button className="btn ghost small" onClick={() => move(i, 1)} disabled={i === scenes.length - 1}>Down</button>
                <button className="btn small danger" onClick={() => setScenes(scenes.filter((x) => x.id !== s.id))}>Remove</button>
              </div>
              <div className="form-grid">
                <label className="field">
                  <span>Shot</span>
                  <input value={s.shot} onChange={(e) => setScenes(scenes.map((x) => x.id === s.id ? { ...x, shot: e.target.value } : x))} />
                </label>
                <label className="field">
                  <span>Seconds</span>
                  <input value={String(s.seconds)} inputMode="numeric" onChange={(e) => setScenes(scenes.map((x) => x.id === s.id ? { ...x, seconds: Number(e.target.value) || 0 } : x))} />
                </label>
              </div>
              <label className="field">
                <span>Text on screen</span>
                <textarea className="area" rows={2} value={s.text} onChange={(e) => setScenes(scenes.map((x) => x.id === s.id ? { ...x, text: e.target.value } : x))} />
              </label>
            </div>
          ))}
        </div>
        <div className="row wrap">
          <button className="btn" onClick={() => setScenes([...scenes, { id: uid(), shot: "New shot", text: "", seconds: 3 }])}>+ Add scene</button>
          <button className="btn ghost" onClick={() => download("storyboard.txt", script())}>Download script</button>
          <button className="btn ghost" onClick={() => onSave({ id: uid(), name: "Video storyboard", kind: "script", body: script(), at: Date.now() })}>Save to files</button>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------ Video Maker ------------------------------ */

export function VideoMaker(props: { onSave: (p: Project) => void }) {
  const { onSave } = props;
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [lines, setLines] = useState("Trade with a stop\nRisk one percent\nStay calm");
  const [seconds, setSeconds] = useState(6);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);

  const supported =
    typeof MediaRecorder !== "undefined" &&
    typeof HTMLCanvasElement !== "undefined" &&
    "captureStream" in HTMLCanvasElement.prototype;

  async function record() {
    const c = canvas.current;
    if (!c || busy) return;
    if (!supported) {
      setNote("This browser cannot record video. Try Chrome on a computer or Android.");
      return;
    }
    setBusy(true);
    setNote(null);
    const w = 720;
    const h = 1280;
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    if (!g) {
      setBusy(false);
      return;
    }
    const stream = c.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm" });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    const done = new Promise<Blob>((resolve) => {
      rec.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
    });
    rec.start();

    const text = lines.split("\n").filter(Boolean);
    const start = performance.now();
    const totalMs = Math.min(15, Math.max(2, seconds)) * 1000;

    await new Promise<void>((resolve) => {
      function frame(now: number) {
        const t = now - start;
        const p = Math.min(1, t / totalMs);
        const grad = g!.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, `hsl(${220 + p * 40}, 60%, ${8 + p * 6}%)`);
        grad.addColorStop(1, `hsl(${30 + p * 20}, 70%, ${18 + p * 10}%)`);
        g!.fillStyle = grad;
        g!.fillRect(0, 0, w, h);
        g!.fillStyle = "rgba(255,255,255,0.06)";
        for (let i = 0; i < 8; i++) {
          g!.beginPath();
          g!.arc(w / 2 + Math.cos(t / 900 + i) * w * 0.35, h / 2 + Math.sin(t / 1100 + i) * h * 0.3, 90 + i * 24, 0, Math.PI * 2);
          g!.fill();
        }
        g!.textAlign = "center";
        g!.fillStyle = "#ffffff";
        g!.font = "700 58px system-ui, sans-serif";
        text.forEach((line, i) => {
          g!.fillText(line, w / 2, h * 0.42 + i * 84, w * 0.86);
        });
        g!.fillStyle = "#f5b027";
        g!.font = "600 30px system-ui, sans-serif";
        g!.fillText("ONYE OBODO", w / 2, h * 0.86);
        if (p < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });

    rec.stop();
    const blob = await done;
    if (url) URL.revokeObjectURL(url);
    setUrl(URL.createObjectURL(blob));
    setBusy(false);
    setNote(`Video ready. ${(blob.size / 1024 / 1024).toFixed(1)} MB webm file.`);
  }

  return (
    <div className="grid-2">
      <section className="card">
        <div className="card-head"><h2>AI Video Generator</h2><Badge tone="muted">{supported ? "Recording ready" : "Not supported"}</Badge></div>
        <p className="muted">Make a short vertical video from text. It records on your device, so no video is uploaded and no key is needed.</p>
        <label className="field">
          <span>Text lines (one per line)</span>
          <textarea className="area" rows={4} value={lines} onChange={(e) => setLines(e.target.value)} />
        </label>
        <label className="field">
          <span>Length: {seconds}s (max 15)</span>
          <input type="range" min={2} max={15} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} />
        </label>
        <div className="row">
          <button className="btn primary" disabled={busy} onClick={() => void record()}>{busy ? "Recording…" : "Make video"}</button>
          {url ? <a className="btn ghost" href={url} download="onye-obodo-video.webm">Download video</a> : null}
          <button className="btn ghost" disabled={!url} onClick={() => onSave({ id: uid(), name: "Social video", kind: "video", body: lines, at: Date.now() })}>Save to files</button>
        </div>
        {note ? <p className="muted small">{note}</p> : null}
        <Caption>A webm file plays in Chrome and most Android phones. Some iPhone apps need an mp4, so convert it before posting.</Caption>
      </section>
      <section className="card">
        <div className="card-head"><h2>Stage</h2></div>
        {url ? (
          <video className="video-out" src={url} controls playsInline />
        ) : (
          <canvas ref={canvas} className="art-canvas" />
        )}
      </section>
    </div>
  );
}

/* -------------------------------- Voice ---------------------------------- */

interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

export function Voice() {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const rec = useRef<RecognitionLike | null>(null);

  const SR =
    (window as unknown as { SpeechRecognition?: new () => RecognitionLike; webkitSpeechRecognition?: new () => RecognitionLike }).SpeechRecognition ??
    (window as unknown as { webkitSpeechRecognition?: new () => RecognitionLike }).webkitSpeechRecognition;

  useEffect(() => {
    return () => {
      try {
        rec.current?.stop();
      } catch {
        // Already stopped.
      }
      window.speechSynthesis?.cancel();
    };
  }, []);

  function listen() {
    if (!SR) {
      setNote("This browser cannot listen to speech. Try Chrome on Android or a computer.");
      return;
    }
    if (listening) {
      rec.current?.stop();
      setListening(false);
      return;
    }
    const r = new SR();
    rec.current = r;
    r.lang = "en-US";
    r.continuous = false;
    r.interimResults = false;
    r.onresult = (e) => {
      const said = e.results[0]?.[0]?.transcript ?? "";
      setText((t) => (t ? `${t} ${said}` : said));
    };
    r.onend = () => setListening(false);
    r.onerror = () => {
      setListening(false);
      setNote("The microphone did not work. Check the browser permission.");
    };
    r.start();
    setListening(true);
    setNote(null);
  }

  function speak() {
    if (!window.speechSynthesis) {
      setNote("This browser cannot speak text.");
      return;
    }
    const u = new SpeechSynthesisUtterance(text || "Nothing to speak yet.");
    u.rate = 0.95;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }

  return (
    <div className="grid-2">
      <section className="card">
        <div className="card-head"><h2>Voice Assistant</h2><Badge tone="muted">{SR ? "Supported" : "Not supported"}</Badge></div>
        <p className="muted">Speak a question, read the text, then listen to it back. Your voice stays in the browser.</p>
        <div className="row">
          <button className="btn primary" onClick={listen}>{listening ? "Stop listening" : "Start listening"}</button>
          <button className="btn" onClick={speak}>Speak the text</button>
        </div>
        <label className="field">
          <span>Text</span>
          <textarea className="area" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="Your words appear here" />
        </label>
        <div className="row">
          <button className="btn ghost" onClick={async () => { await copyText(text); }}>Copy</button>
          <button className="btn ghost" onClick={() => { setText(""); window.speechSynthesis?.cancel(); }}>Clear</button>
        </div>
        {note ? <p className="muted small">{note}</p> : null}
        <Caption>Speech uses the browser engine. Some browsers send audio to their own server to convert it.</Caption>
      </section>
      <section className="card">
        <div className="card-head"><h2>Try saying</h2></div>
        <ul className="plain-list">
          {["Explain my risk in simple words", "What is a Stop Loss?", "How many lots should I trade?", "Read my open positions"].map((s) => (
            <li key={s}><div><span>{s}</span></div><button className="link" onClick={() => setText(s)}>Use</button></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
