import { useEffect, useRef, useState } from "react";
import { timeLabel, uid, type Chat, type ChatMessage } from "./store";

const QUICK_PROMPTS = [
  "How is my account right now?",
  "Explain a Stop Loss in simple words",
  "How much should I risk on one trade?",
  "What does RSI tell me?",
];

interface Status {
  configured: boolean;
  provider?: string;
  model: string;
  fromApp?: boolean;
}

function engineName(status: Status | null): string {
  if (status?.provider === "google") return "Google AI";
  if (status?.provider === "freebuff") return "Freebuff";
  if (status?.provider === "built-in") return "Built-in engine";
  return "AI";
}

export function Nexa({ chats, onChange, context }: { chats: Chat[]; onChange: (chats: Chat[]) => void; context?: string }) {
  const [activeId, setActiveId] = useState<string | null>(chats[0]?.id ?? null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [keyDraft, setKeyDraft] = useState("");
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyNote, setKeyNote] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const active = chats.find((c) => c.id === activeId) ?? null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [active?.messages.length, busy, activeId]);

  useEffect(() => {
    let live = true;
    fetch("/api/nexa/status")
      .then((r) => r.json())
      .then((d: Status) => {
        if (live) setStatus(d);
      })
      .catch(() => {
        if (live) setStatus({ configured: false, model: "" });
      });
    return () => {
      live = false;
    };
  }, []);

  async function callNexa(history: ChatMessage[]): Promise<string> {
    let res: Response;
    try {
      res = await fetch("/api/nexa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.map((m) => ({ role: m.role, content: m.text })),
          context: context ?? "",
        }),
      });
    } catch {
      throw new Error("Network error. Check your connection and try again.");
    }
    const data = (await res.json().catch(() => null)) as { reply?: string; error?: string } | null;
    if (!res.ok) throw new Error(data?.error ?? `Request failed with status ${res.status}.`);
    const reply = data?.reply?.trim();
    if (!reply) throw new Error("NEXA sent an empty answer. Try a shorter question.");
    return reply;
  }

  async function saveKey() {
    const key = keyDraft.trim();
    if (!key || keyBusy) return;
    setKeyBusy(true);
    setKeyNote(null);
    try {
      const res = await fetch("/api/nexa/key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      const data = (await res.json().catch(() => null)) as (Status & { error?: string }) | null;
      if (!res.ok) throw new Error(data?.error ?? `The server answered with status ${res.status}.`);
      setStatus({ configured: true, provider: data?.provider, model: data?.model ?? "", fromApp: true });
      setKeyDraft("");
      setShowForm(false);
      setKeyNote(`Google AI is connected. Model: ${data?.model ?? ""}.`);
    } catch (e) {
      setKeyNote(e instanceof Error ? e.message : "The key check failed. Try again.");
    } finally {
      setKeyBusy(false);
    }
  }

  async function send() {
    const text = draft.trim();
    if (!text || busy) return;

    setError(null);
    setBusy(true);
    setDraft("");

    const userMsg: ChatMessage = { id: uid(), role: "user", text, at: Date.now() };
    let target = active;
    let nextChats = chats;
    if (!target) {
      target = { id: uid(), title: text.slice(0, 46) + (text.length > 46 ? "…" : ""), at: Date.now(), messages: [] };
      nextChats = [target, ...chats];
      setActiveId(target.id);
    }
    const chatId = target.id;
    const history = [...target.messages, userMsg];
    nextChats = nextChats.map((c) =>
      c.id === chatId ? { ...c, at: Date.now(), messages: [...c.messages, userMsg] } : c,
    );
    onChange(nextChats);

    try {
      const answer = await callNexa(history);
      const reply: ChatMessage = { id: uid(), role: "assistant", text: answer, at: Date.now() };
      onChange(
        nextChats.map((c) =>
          c.id === chatId ? { ...c, at: Date.now(), messages: [...c.messages, reply] } : c,
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "The request failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function deleteChat(id: string) {
    onChange(chats.filter((c) => c.id !== id));
    if (activeId === id) setActiveId(null);
  }

  return (
    <div className="nexa">
      <aside className="card chat-side">
        <button className="btn primary block" onClick={() => { setActiveId(null); setDraft(""); setError(null); inputRef.current?.focus(); }}>
          + New chat
        </button>
        <div className="chat-list">
          {chats.length === 0 ? (
            <p className="empty">No saved chats yet. Your chats are kept in this browser.</p>
          ) : (
            chats.map((c) => (
              <div key={c.id} className={`chat-item${c.id === activeId ? " on" : ""}`}>
                <button className="chat-open" onClick={() => { setActiveId(c.id); setError(null); }}>
                  <strong>{c.title}</strong>
                  <small>{timeLabel(c.at)} · {c.messages.length} messages</small>
                </button>
                <button className="chat-del" title="Delete chat" aria-label={`Delete ${c.title}`} onClick={() => deleteChat(c.id)}>
                  ×
                </button>
              </div>
            ))
          )}
        </div>
        <div className="chat-key">
          {status?.configured ? (
            <Badge tone="pos">{engineName(status)} connected</Badge>
          ) : (
            <Badge tone="warn">Built-in engine</Badge>
          )}
          <small className="muted">
            {status?.configured
              ? `Model: ${status.model}`
              : "NEXA answers now with the built-in engine. A Google AI key gives longer, smarter answers."}
          </small>
          {status?.configured ? (
            <button
              className="btn"
              onClick={() => {
                setShowForm(true);
                setKeyNote(null);
              }}
            >
              Change key
            </button>
          ) : null}
          <small className="muted">Chats are saved in this browser only.</small>
        </div>
      </aside>

      <section className="card chat-main">
        <div className="card-head">
          <h2>NEXA AI Chat</h2>
          <Badge tone="muted">{status?.configured ? `${engineName(status)} engine` : "Built-in engine"}</Badge>
        </div>

        {keyNote ? <small className="muted">{keyNote}</small> : null}

        {status && (!status.configured || showForm) ? (
          <div className="key-box">
            <p><strong>{status.configured ? "Use another Google AI key" : "Add a Google AI key (optional)"}</strong></p>
            <p className="muted">
              NEXA works without a key through the built-in engine. A free Google AI key gives fuller answers. The page sends
              the key to the app server one time. The server keeps it in memory only. It is not saved in a file and not saved
              in this browser. A restart of the app clears it.
            </p>
            <input
              type="password"
              value={keyDraft}
              placeholder="Paste the key (starts with AIza)"
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setKeyDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void saveKey();
                }
              }}
            />
            <div className="row wrap">
              <button className="btn primary" disabled={keyBusy || keyDraft.trim().length < 20} onClick={() => void saveKey()}>
                {keyBusy ? "Checking the key…" : "Connect Google AI"}
              </button>
              {status.configured ? (
                <button className="btn" onClick={() => { setShowForm(false); setKeyDraft(""); }}>
                  Cancel
                </button>
              ) : null}
            </div>
            <small>
              <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Get a free Google AI key ↗</a>
            </small>
          </div>
        ) : null}

        <div className="messages">
          {!active || active.messages.length === 0 ? (
            <div className="chat-intro">
              <h3>Ask NEXA about markets and risk</h3>
              <p className="muted">NEXA can explain the app, a Stop Loss, position sizing and market terms. It does not predict prices and it does not give financial advice.</p>
              <div className="row wrap">
                {QUICK_PROMPTS.map((q) => (
                  <button key={q} className="chip" onClick={() => { setDraft(q); inputRef.current?.focus(); }}>{q}</button>
                ))}
              </div>
            </div>
          ) : (
            active.messages.map((m) => (
              <div key={m.id} className={`msg ${m.role}`}>
                <div className="msg-bubble">{m.text}</div>
                <small>{m.role === "assistant" ? "NEXA" : "You"} · {timeLabel(m.at)}</small>
              </div>
            ))
          )}
          {busy ? (
            <div className="msg assistant">
              <div className="msg-bubble typing">NEXA is thinking…</div>
            </div>
          ) : null}
          <div ref={bottomRef} />
        </div>

        {error ? <div className="chat-error">{error}</div> : null}

        <div className="composer">
          <textarea
            ref={inputRef}
            rows={2}
            placeholder="Ask NEXA about markets, risk or how to use the app"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <button className="btn primary" disabled={busy || !draft.trim()} onClick={() => void send()}>
            {busy ? "Sending…" : "Send"}
          </button>
        </div>
        <small className="muted">NEXA can be wrong. Prices in this app are simulated. This is not financial advice.</small>
      </section>
    </div>
  );
}

function Badge({ children, tone }: { children: React.ReactNode; tone?: "pos" | "neg" | "warn" | "muted" }) {
  return <span className={`badge${tone ? ` badge-${tone}` : ""}`}>{children}</span>;
}
