import { useEffect, useMemo, useRef, useState } from "react";
import { timeLabel, uid, type AppState, type Chat, type Project, type SavedSite } from "./store";
import { Badge, Caption, copyText, download } from "./ui";

/* ----------------------------- Smart Browser ----------------------------- */

const BLOCKED = ["javascript:", "data:text/html;base64", "file:"];

function cleanUrl(raw: string): string {
  const t = raw.trim();
  if (!t) return "";
  if (/^https?:\/\//i.test(t)) return t;
  return `https://${t}`;
}

export function SmartBrowser() {
  const [addr, setAddr] = useState("https://example.com");
  const [src, setSrc] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const history = useRef<string[]>([]);

  const start = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;font-family:system-ui;background:#0b1220;color:#e8eefb;display:grid;place-items:center;height:100vh;text-align:center"><div><h2 style="margin:0 0 8px">Smart Browser</h2><p style="color:#93a4c2;max-width:34ch;margin:0 auto;line-height:1.6">Type a site address above. Many sites block being shown inside another app. If a page stays blank, use "Open in new tab".</p></div></body>`;

  function go(url = addr) {
    const next = cleanUrl(url);
    if (!next) return;
    if (BLOCKED.some((b) => next.toLowerCase().startsWith(b))) {
      setNote("That address type is blocked for safety.");
      return;
    }
    setNote(null);
    setAddr(next);
    history.current.push(next);
    setSrc(next);
  }

  function back() {
    history.current.pop();
    const prev = history.current[history.current.length - 1];
    if (prev) {
      setSrc(prev);
      setAddr(prev);
    } else {
      setSrc("");
    }
  }

  return (
    <section className="card">
      <div className="card-head"><h2>Smart Browser</h2><Badge tone="muted">No tracking</Badge></div>
      <div className="row">
        <button className="btn ghost small" onClick={back}>←</button>
        <button className="btn ghost small" onClick={() => go()}>↻</button>
        <input className="search grow" value={addr} onChange={(e) => setAddr(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") go(); }} placeholder="Type a site address" />
        <button className="btn primary small" onClick={() => go()}>Go</button>
      </div>
      <div className="row wrap">
        <a className="link" href={cleanUrl(addr)} target="_blank" rel="noreferrer">Open in new tab ↗</a>
        <button className="link" onClick={() => { setSrc(""); setAddr(""); }}>Start page</button>
      </div>
      {note ? <p className="chat-error">{note}</p> : null}
      <div className="frame-wrap">
        {src ? (
          <iframe title="Smart Browser" src={src} className="frame" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerPolicy="no-referrer" />
        ) : (
          <iframe title="Start page" srcDoc={start} className="frame" />
        )}
      </div>
      <Caption>Some sites refuse to open inside another app. That is their choice. Use the new-tab link.</Caption>
    </section>
  );
}

/* ------------------------------ Deploy & Host ---------------------------- */

export function DeployHost(props: {
  sites: SavedSite[];
  onSave: (s: SavedSite) => void;
  onDelete: (id: string) => void;
}) {
  const { sites, onSave, onDelete } = props;
  const [name, setName] = useState("my-site");
  const [html, setHtml] = useState(
    `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>My site</title>\n</head>\n<body style="font-family:system-ui;padding:40px">\n  <h1>Hello from ONYE OBODO</h1>\n  <p>This page runs on its own.</p>\n</body>\n</html>`,
  );
  const [preview, setPreview] = useState(false);

  return (
    <div className="stack">
      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h2>Deploy & Host (Free)</h2><Badge tone="muted">Static page</Badge></div>
          <p className="muted">Paste a full HTML page. Preview it, save it here, and download it. You can then put it on any free static host.</p>
          <div className="form-grid">
            <label className="field"><span>Page name</span><input value={name} onChange={(e) => setName(e.target.value.replace(/[^a-z0-9-]/gi, "-").toLowerCase())} /></label>
            <label className="field"><span>File</span><input value={`${name || "my-site"}.html`} readOnly /></label>
          </div>
          <label className="field">
            <span>HTML</span>
            <textarea className="area code" rows={10} value={html} onChange={(e) => setHtml(e.target.value)} spellCheck={false} />
          </label>
          <div className="row wrap">
            <button className="btn primary" onClick={() => { onSave({ id: uid(), name: name || "my-site", html, at: Date.now() }); setPreview(true); }}>
              Save page
            </button>
            <button className="btn ghost" onClick={() => download(`${name || "my-site"}.html`, html, "text/html")}>Download HTML</button>
            <button className="btn ghost" onClick={() => setPreview((v) => !v)}>{preview ? "Hide preview" : "Preview"}</button>
            <button className="btn ghost" onClick={async () => { await copyText(html); }}>Copy HTML</button>
          </div>
        </section>

        <section className="card">
          <div className="card-head"><h2>Free host steps</h2></div>
          <ol className="steps-list">
            <li>Download the HTML file from the button on the left.</li>
            <li>Open a free static host in a new tab. Netlify Drop, Cloudflare Pages, GitHub Pages and Vercel all host static files free.</li>
            <li>Drag the file into the host, or upload it.</li>
            <li>The host gives you a public link. Share that link.</li>
          </ol>
          <p className="notice">This app cannot publish to the internet by itself. It has no server that keeps your page online. Do not believe any app that says it can.</p>
          <hr />
          <h3>Free host links</h3>
          <ul className="plain-list">
            <li><div><strong>Netlify Drop</strong><small>Drag a folder. No account at first.</small></div><a className="link" href="https://app.netlify.com/drop" target="_blank" rel="noreferrer">Open ↗</a></li>
            <li><div><strong>Cloudflare Pages</strong><small>Free static hosting and fast edge.</small></div><a className="link" href="https://pages.cloudflare.com" target="_blank" rel="noreferrer">Open ↗</a></li>
            <li><div><strong>GitHub Pages</strong><small>Free with a GitHub account.</small></div><a className="link" href="https://pages.github.com" target="_blank" rel="noreferrer">Open ↗</a></li>
          </ul>
        </section>
      </div>

      {preview ? (
        <section className="card">
          <div className="card-head"><h2>Preview</h2><Badge tone="muted">{name || "my-site"}.html</Badge></div>
          <div className="frame-wrap"><iframe title="Page preview" srcDoc={html} className="frame" sandbox="allow-scripts" /></div>
        </section>
      ) : null}

      <section className="card">
        <div className="card-head"><h2>Saved pages</h2><Badge tone="muted">{sites.length}</Badge></div>
        {sites.length === 0 ? (
          <p className="empty">No page saved yet.</p>
        ) : (
          <div className="mini-table">
            {sites.map((s) => (
              <div key={s.id} className="mini-row">
                <div><strong>{s.name}.html</strong><small>{timeLabel(s.at)} · {(s.html.length / 1024).toFixed(1)} kB</small></div>
                <div className="row">
                  <button className="btn small" onClick={() => download(`${s.name}.html`, s.html, "text/html")}>Download</button>
                  <button className="link danger-text" onClick={() => onDelete(s.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* --------------------------- App / Site Builder -------------------------- */

const TEMPLATES = [
  { name: "Trader bio", head: "Meet your trader", body: "I trade with a plan, a stop and a small risk. No promises, just process.", accent: "#f5b027" },
  { name: "Signal page", head: "Daily market note", body: "One pair, one idea, one stop. Written every morning before London opens.", accent: "#36d399" },
  { name: "Course page", head: "Learn the safe basics", body: "Six short lessons on risk, position size and Stop Loss placement.", accent: "#60a5fa" },
];

export function SiteBuilder(props: { onSave: (p: Project) => void; onSite: (s: SavedSite) => void }) {
  const { onSave, onSite } = props;
  const [tpl, setTpl] = useState(0);
  const [title, setTitle] = useState(TEMPLATES[0].head);
  const [body, setBody] = useState(TEMPLATES[0].body);
  const [accent, setAccent] = useState(TEMPLATES[0].accent);
  const [footer, setFooter] = useState("Built with ONYE OBODO");

  const html = useMemo(
    () => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title.replace(/[<>]/g, "")}</title>
<style>
  :root { color-scheme: dark; }
  body { margin:0; font-family:system-ui,-apple-system,Segoe UI,sans-serif; background:#0b1220; color:#e8eefb; }
  main { max-width:640px; margin:0 auto; padding:64px 24px; }
  .tag { display:inline-block; padding:6px 12px; border-radius:999px; border:1px solid ${accent}; color:${accent}; font-size:12px; letter-spacing:1px; }
  h1 { font-size:40px; line-height:1.15; margin:18px 0 14px; }
  p { color:#93a4c2; line-height:1.7; font-size:17px; }
  a.button { display:inline-block; margin-top:24px; padding:13px 20px; border-radius:10px; background:${accent}; color:#12100b; font-weight:700; text-decoration:none; }
  footer { margin-top:56px; font-size:12px; color:#6b7a91; }
</style>
</head>
<body>
<main>
  <span class="tag">ONYE OBODO</span>
  <h1>${title.replace(/[<>]/g, "")}</h1>
  <p>${body.replace(/[<>]/g, "")}</p>
  <a class="button" href="#contact">Get in touch</a>
  <footer>${footer.replace(/[<>]/g, "")}</footer>
</main>
</body>
</html>`,
    [title, body, accent, footer],
  );

  return (
    <div className="grid-2">
      <section className="card">
        <div className="card-head"><h2>App & Website Builder</h2><Badge tone="muted">One file</Badge></div>
        <div className="row wrap">
          {TEMPLATES.map((t, i) => (
            <button key={t.name} className={`chip${tpl === i ? " on" : ""}`} onClick={() => { setTpl(i); setTitle(t.head); setBody(t.body); setAccent(t.accent); }}>
              {t.name}
            </button>
          ))}
        </div>
        <label className="field"><span>Headline</span><input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="field"><span>Text</span><textarea className="area" rows={4} value={body} onChange={(e) => setBody(e.target.value)} /></label>
        <div className="row">
          <label className="field grow"><span>Accent colour</span><input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} /></label>
          <label className="field grow"><span>Footer</span><input value={footer} onChange={(e) => setFooter(e.target.value)} /></label>
        </div>
        <div className="row wrap">
          <button className="btn primary" onClick={() => download(`${title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "site"}.html`, html, "text/html")}>Download page</button>
          <button className="btn ghost" onClick={() => onSite({ id: uid(), name: title.slice(0, 30) || "site", html, at: Date.now() })}>Save to Deploy & Host</button>
          <button className="btn ghost" onClick={() => onSave({ id: uid(), name: title.slice(0, 40), kind: "site", body: html, at: Date.now() })}>Save to files</button>
        </div>
        <Caption>The page is one file with its own style. It opens on any phone or computer with no build step.</Caption>
      </section>
      <section className="card">
        <div className="card-head"><h2>Live preview</h2><Badge tone="muted">Instant</Badge></div>
        <div className="frame-wrap tall"><iframe title="Builder preview" srcDoc={html} className="frame" sandbox="allow-scripts" /></div>
      </section>
    </div>
  );
}

/* ------------------------------- Saved Chats ----------------------------- */

export function SavedChats(props: {
  chats: Chat[];
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onOpen: () => void;
}) {
  const { chats, onDelete, onRename, onOpen } = props;
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  return (
    <section className="card">
      <div className="card-head"><h2>Saved Chats</h2><Badge tone="muted">{chats.length}</Badge></div>
      <p className="muted">Every chat is kept in this browser. Open a chat in NEXA to continue it.</p>
      {chats.length === 0 ? (
        <p className="empty">No chat yet. Ask NEXA a question and the chat is saved here.</p>
      ) : (
        <div className="mini-table">
          {chats.map((c) => (
            <div key={c.id} className="mini-row">
              <div>
                {editing === c.id ? (
                  <div className="row">
                    <input className="search" value={draft} onChange={(e) => setDraft(e.target.value)} />
                    <button className="btn small" onClick={() => { onRename(c.id, draft.trim() || c.title); setEditing(null); }}>Save</button>
                  </div>
                ) : (
                  <>
                    <strong>{c.title}</strong>
                    <small>{c.messages.length} messages · {timeLabel(c.at)}</small>
                  </>
                )}
              </div>
              <div className="row">
                <button className="btn small" onClick={onOpen}>Open in NEXA</button>
                <button className="btn ghost small" onClick={() => { setEditing(c.id); setDraft(c.title); }}>Rename</button>
                <button className="btn ghost small" onClick={() => download(`${c.title.slice(0, 24)}.txt`, c.messages.map((m) => `${m.role === "assistant" ? "NEXA" : "You"}: ${m.text}`).join("\n\n"))}>Export</button>
                <button className="link danger-text" onClick={() => onDelete(c.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* --------------------------- My Files & Projects ------------------------- */

export function Files(props: {
  projects: Project[];
  tracksCount: number;
  sitesCount: number;
  state: AppState;
  onDelete: (id: string) => void;
}) {
  const { projects, tracksCount, sitesCount, state, onDelete } = props;

  function exportBackup() {
    download("onye-obodo-backup.json", JSON.stringify(state, null, 2), "application/json");
  }

  return (
    <div className="stack">
      <div className="grid-4">
        <div className="stat"><span className="stat-label">Projects</span><strong>{projects.length}</strong><span className="stat-hint">Saved on this device</span></div>
        <div className="stat"><span className="stat-label">Music tracks</span><strong>{tracksCount}</strong><span className="stat-hint">Preset settings only</span></div>
        <div className="stat"><span className="stat-label">Web pages</span><strong>{sitesCount}</strong><span className="stat-hint">Ready to download</span></div>
        <div className="stat"><span className="stat-label">Chats</span><strong>{state.chats.length}</strong><span className="stat-hint">Text only</span></div>
      </div>

      <section className="card">
        <div className="card-head"><h2>My Files & Projects</h2><button className="link" onClick={exportBackup}>Export full backup</button></div>
        {projects.length === 0 ? (
          <p className="empty">No project saved yet. Use "Save to files" inside a studio.</p>
        ) : (
          <div className="mini-table">
            {projects.map((p) => (
              <div key={p.id} className="mini-row">
                <div>
                  <strong>{p.name}</strong>
                  <small>{p.kind} · {timeLabel(p.at)} · {(p.body.length / 1024).toFixed(1)} kB</small>
                </div>
                <div className="row">
                  {p.kind === "site" ? (
                    <button className="btn small" onClick={() => download(`${p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.html`, p.body, "text/html")}>Download</button>
                  ) : (
                    <button className="btn small" onClick={() => download(`${p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`, p.body)}>Download</button>
                  )}
                  <button className="link danger-text" onClick={() => onDelete(p.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
        <Caption>Files live in this browser only. Clearing browser data removes them. Export a backup to keep a copy.</Caption>
      </section>
    </div>
  );
}

/* ---------------------------- Credits & Rewards -------------------------- */

export function Credits({ state }: { state: AppState }) {
  const points =
    state.closed.length * 10 +
    state.decisions.length * 5 +
    state.projects.length * 8 +
    state.tracks.length * 5 +
    state.strategies.length * 6 +
    state.chats.length * 3;

  const badges = [
    { name: "First protected trade", done: state.closed.length > 0 || state.positions.length > 0 },
    { name: "First market study", done: state.decisions.length > 0 },
    { name: "Ten closing trades", done: state.closed.length >= 10 },
    { name: "Three saved projects", done: state.projects.length >= 3 },
    { name: "One music track", done: state.tracks.length > 0 },
    { name: "One saved strategy", done: state.strategies.length > 0 },
    { name: "Used the AI chat", done: state.chats.length > 0 },
  ];
  const earned = badges.filter((b) => b.done).length;

  return (
    <div className="stack">
      <section className="card">
        <div className="card-head"><h2>Credits & Rewards</h2><Badge tone="muted">{earned}/{badges.length} badges</Badge></div>
        <div className="big-out">{points} points</div>
        <p className="muted">Points come from practice and study. They have no cash value and cannot be bought or sold.</p>
        <div className="bar"><span style={{ width: `${(earned / badges.length) * 100}%` }} /></div>
      </section>
      <section className="card">
        <div className="card-head"><h2>Badges</h2></div>
        <ul className="plain-list">
          {badges.map((b) => (
            <li key={b.name}><div><strong>{b.name}</strong><small>{b.done ? "Earned" : "Not yet"}</small></div><Badge tone={b.done ? "pos" : "muted"}>{b.done ? "Done" : "Open"}</Badge></li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ---------------------------- Connected Engines -------------------------- */

interface EngineRow {
  name: string;
  detail: string;
  state: "active" | "fallback" | "off";
}

export function Engines(props: { marketLive: boolean; onCheck: () => void }) {
  const { marketLive, onCheck } = props;
  const [ai, setAi] = useState<{ configured: boolean; provider?: string; model?: string } | null>(null);
  const [storage, setStorage] = useState<"active" | "off">("off");
  const [video, setVideo] = useState(false);
  const [voice, setVoice] = useState(false);
  const [busy, setBusy] = useState(false);

  const check = useMemo(
    () => async () => {
      setBusy(true);
      try {
        const r = await fetch("/api/nexa/status");
        setAi((await r.json()) as { configured: boolean; provider?: string; model?: string });
      } catch {
        setAi({ configured: false });
      }
      try {
        localStorage.setItem("onye-obodo-check", "1");
        localStorage.removeItem("onye-obodo-check");
        setStorage("active");
      } catch {
        setStorage("off");
      }
      setVideo(typeof MediaRecorder !== "undefined" && "captureStream" in HTMLCanvasElement.prototype);
      setVoice(typeof window.speechSynthesis !== "undefined");
      setBusy(false);
      onCheck();
    },
    [onCheck],
  );

  useEffect(() => {
    void check();
  }, [check]);

  const rows: EngineRow[] = [
    {
      name: "AI engine (NEXA)",
      detail: ai?.configured ? `Connected · ${ai.provider ?? "AI"} · ${ai.model ?? ""}` : "No key. The built-in rule engine answers.",
      state: ai?.configured ? "active" : "fallback",
    },
    { name: "Market feed", detail: marketLive ? "Live source, else built-in simulator" : "Built-in simulator", state: marketLive ? "active" : "fallback" },
    { name: "Local storage", detail: storage === "active" ? "Saving on this device with a backup copy" : "Blocked. The app keeps data in memory.", state: storage },
    { name: "Music engine", detail: "Web Audio, 19 presets, on device", state: "active" },
    { name: "Art engine", detail: "Canvas drawing, on device", state: "active" },
    { name: "Video engine", detail: video ? "Canvas plus MediaRecorder" : "Not supported in this browser", state: video ? "active" : "off" },
    { name: "Voice engine", detail: voice ? "Browser speech" : "Not supported in this browser", state: voice ? "active" : "off" },
    { name: "Hosting", detail: "Static pages you download and host free", state: "active" },
  ];

  return (
    <div className="stack">
      <section className="card">
        <div className="card-head">
          <h2>Connected Engines</h2>
          <button className="btn small" disabled={busy} onClick={() => void check()}>{busy ? "Checking…" : "Reconnect all"}</button>
        </div>
        <p className="muted">The app checks each engine and moves to the next one by itself. You do not need to set anything.</p>
        <div className="mini-table">
          {rows.map((r) => (
            <div key={r.name} className="mini-row">
              <div><strong>{r.name}</strong><small>{r.detail}</small></div>
              <Badge tone={r.state === "active" ? "pos" : r.state === "fallback" ? "warn" : "neg"}>{r.state}</Badge>
            </div>
          ))}
        </div>
      </section>
      <section className="card">
        <div className="card-head"><h2>Fallback order</h2></div>
        <ol className="steps-list">
          <li>Your Google AI key, when you add one in NEXA AI Chat.</li>
          <li>Server key from the app owner, when one is set.</li>
          <li>Built-in rule engine. It always answers.</li>
        </ol>
        <p className="notice">The built-in engine gives clear answers about risk and the app. It is not a large language model. The app says which engine answered.</p>
      </section>
    </div>
  );
}

/* -------------------------------- About ---------------------------------- */

export function About(props: { onReset: () => void; onRecover: () => void }) {
  const { onReset, onRecover } = props;
  const [confirm, setConfirm] = useState(false);

  const terms = [
    ["Pip", "The smallest usual price step of a market."],
    ["Lot", "The size of a trade. 1 standard lot is 100,000 units."],
    ["Stop Loss", "A price that closes your trade to cap the loss."],
    ["Take Profit", "A price that closes your trade in profit."],
    ["Risk per trade", "The most you accept to lose on one trade, as a share of your account."],
    ["R:R", "Reward to risk. A 2:1 trade aims to win twice what it risks."],
    ["Spread", "The gap between the buy price and the sell price."],
    ["Leverage", "Borrowed size. It raises both profit and loss."],
    ["Drawdown", "How far your account falls from its best level."],
    ["Pending order", "An order that waits for price to reach a level."],
    ["Session", "A block of trading hours for a market centre."],
    ["RSI", "A 0 to 100 reading of recent price strength."],
  ];

  return (
    <div className="stack">
      <section className="card">
        <div className="card-head"><h2>About ONYE OBODO</h2><Badge tone="muted">v1.0</Badge></div>
        <p>
          ONYE OBODO is one app for forex practice, AI chat and simple media tools. It runs in your browser, keeps your data on
          your device, and needs no account.
        </p>
        <p className="muted">
          It is not a broker. It does not hold money. It does not give financial advice. All trading here is a simulation with
          virtual money.
        </p>
        <div className="grid-2">
          <ul className="plain-list">
            <li><div><strong>Your data</strong><small>Saved in this browser, with a backup copy</small></div><button className="link" onClick={onRecover}>Recover data</button></li>
            <li><div><strong>Reset everything</strong><small>Clears trades, chats, files and settings</small></div>
              <button className="link danger-text" onClick={() => setConfirm(true)}>Reset</button>
            </li>
          </ul>
          <div className="notice">If the app looks empty after a crash, tap "Recover data". The backup copy usually brings your work back.</div>
        </div>
        {confirm ? (
          <div className="precheck bad">
            <strong>Reset all data?</strong>
            <p>This removes your practice account, chats, saved files and settings from this browser.</p>
            <div className="row">
              <button className="btn danger" onClick={() => { onReset(); setConfirm(false); }}>Yes, reset</button>
              <button className="btn ghost" onClick={() => setConfirm(false)}>Cancel</button>
            </div>
          </div>
        ) : null}
      </section>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h2>Simple guide</h2></div>
          <ol className="steps-list">
            <li>Open Dashboard and read your balance and limits.</li>
            <li>Run a market study in the AI Command Centre.</li>
            <li>Go to the Trade Terminal and pick a market.</li>
            <li>Set a Stop Loss. The order is blocked without one.</li>
            <li>Place the protected demo order and watch it in Open positions.</li>
            <li>Review Risk & Control and the Activity Log at the end of the day.</li>
          </ol>
        </section>
        <section className="card">
          <div className="card-head"><h2>Glossary</h2></div>
          <ul className="plain-list">
            {terms.map(([t, d]) => <li key={t}><div><strong>{t}</strong><small>{d}</small></div></li>)}
          </ul>
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h2>Support</h2></div>
        <p className="muted">For help, write down the page name and what you tapped. That makes the problem fast to find.</p>
      </section>
    </div>
  );
}
