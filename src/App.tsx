import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  money,
  rsi,
  sessions,
  tickMarket,
  seedMarket,
  pipSize,
  type Group,
  type Instrument,
} from "./market";
import {
  analyse,
  autoLots,
  checkOrder,
  DEFAULT_LIMITS,
  pipValue,
  toPips,
  type Analysis,
  type Side,
} from "./engine";
import {
  initialState,
  loadState,
  logEntry,
  roundUpOf,
  saveState,
  timeLabel,
  uid,
  type AppState,
  type ClosedTrade,
  type Decision,
  type LogKind,
  type PendingOrder,
  type Position,
  type PriceAlert,
  type Project,
  type RoundUp,
  type SavedSite,
  type Strategy,
  type Track,
} from "./store";
import { Nexa } from "./Nexa";

const StrategyLab = lazy(() => import("./lab").then((m) => ({ default: m.StrategyLab })));
const Custody = lazy(() => import("./lab").then((m) => ({ default: m.Custody })));
const Tools = lazy(() => import("./lab").then((m) => ({ default: m.Tools })));
const MusicStudio = lazy(() => import("./media").then((m) => ({ default: m.MusicStudio })));
const MusicLibrary = lazy(() => import("./media").then((m) => ({ default: m.MusicLibrary })));
const MediaDesk = lazy(() => import("./media").then((m) => ({ default: m.MediaDesk })));
const CoverArt = lazy(() => import("./media").then((m) => ({ default: m.CoverArt })));
const Storyboard = lazy(() => import("./media").then((m) => ({ default: m.Storyboard })));
const VideoMaker = lazy(() => import("./media").then((m) => ({ default: m.VideoMaker })));
const Voice = lazy(() => import("./media").then((m) => ({ default: m.Voice })));
const SmartBrowser = lazy(() => import("./work").then((m) => ({ default: m.SmartBrowser })));
const DeployHost = lazy(() => import("./work").then((m) => ({ default: m.DeployHost })));
const SiteBuilder = lazy(() => import("./work").then((m) => ({ default: m.SiteBuilder })));
const SavedChats = lazy(() => import("./work").then((m) => ({ default: m.SavedChats })));
const Files = lazy(() => import("./work").then((m) => ({ default: m.Files })));
const Credits = lazy(() => import("./work").then((m) => ({ default: m.Credits })));
const Engines = lazy(() => import("./work").then((m) => ({ default: m.Engines })));
const About = lazy(() => import("./work").then((m) => ({ default: m.About })));

type Page =
  | "dashboard"
  | "terminal"
  | "markets"
  | "strategy"
  | "custody"
  | "ai"
  | "risk"
  | "activity"
  | "nexa"
  | "chats"
  | "browser"
  | "deploy"
  | "tools"
  | "music"
  | "library"
  | "builder"
  | "media"
  | "art"
  | "storyboard"
  | "video"
  | "voice"
  | "files"
  | "credits"
  | "engines"
  | "about";

const NAV_GROUPS: { title: string; items: { id: Page; label: string; icon: string }[] }[] = [
  {
    title: "Forex desk",
    items: [
      { id: "dashboard", label: "Dashboard", icon: "◧" },
      { id: "terminal", label: "Trade Terminal", icon: "⇅" },
      { id: "markets", label: "Markets", icon: "◎" },
      { id: "strategy", label: "Strategy Lab", icon: "∿" },
      { id: "custody", label: "Custody & Round-Up", icon: "◍" },
      { id: "risk", label: "Risk & Control", icon: "🛡" },
      { id: "activity", label: "Activity Log", icon: "☰" },
    ],
  },
  {
    title: "NEXA & media",
    items: [
      { id: "ai", label: "AI Command Centre", icon: "✦" },
      { id: "nexa", label: "NEXA AI Chat", icon: "✧" },
      { id: "chats", label: "Saved Chats", icon: "❐" },
      { id: "browser", label: "Smart Browser", icon: "⌕" },
      { id: "deploy", label: "Deploy & Host", icon: "⇧" },
      { id: "tools", label: "Power Tools & Calc", icon: "⚙" },
      { id: "music", label: "AI Music Studio", icon: "♫" },
      { id: "library", label: "My Music Library", icon: "♪" },
      { id: "builder", label: "App & Website Builder", icon: "▣" },
      { id: "media", label: "5-Language Media Desk", icon: "✎" },
      { id: "art", label: "Image & Cover Art", icon: "◨" },
      { id: "storyboard", label: "Video Storyboard", icon: "▤" },
      { id: "video", label: "AI Video", icon: "▶" },
      { id: "voice", label: "Voice Assistant", icon: "◉" },
      { id: "files", label: "My Files & Projects", icon: "🗀" },
      { id: "credits", label: "Credits & Rewards", icon: "★" },
      { id: "engines", label: "Connected Engines", icon: "⛁" },
      { id: "about", label: "About & Guide", icon: "?" },
    ],
  },
];

const NAV = NAV_GROUPS.flatMap((g) => g.items);

const GROUP_ORDER: Group[] = ["Majors", "Crosses", "Exotics", "Metals", "Energy", "Indices", "Crypto", "Stocks"];

function fmt(inst: Instrument, n: number): string {
  return n.toFixed(inst.digits);
}

function pnlOf(p: Position, price: number, inst: Instrument): number {
  return (price - p.entry) * (p.side === "buy" ? 1 : -1) * p.lots * inst.contract;
}

function Sparkline({ data, up }: { data: number[]; up: boolean }) {
  const w = 96;
  const h = 28;
  const slice = data.slice(-24);
  const min = Math.min(...slice);
  const max = Math.max(...slice);
  const span = max - min || 1;
  const pts = slice
    .map((v, i) => `${(i / (slice.length - 1)) * w},${h - ((v - min) / span) * h}`)
    .join(" ");
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <polyline points={pts} fill="none" stroke={up ? "#36d399" : "#f87272"} strokeWidth="1.6" />
    </svg>
  );
}

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "pos" | "neg" | "warn" }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <strong className={tone ? `tone-${tone}` : ""}>{value}</strong>
      {hint ? <span className="stat-hint">{hint}</span> : null}
    </div>
  );
}

function Badge({ children, tone }: { children: React.ReactNode; tone?: "pos" | "neg" | "warn" | "muted" }) {
  return <span className={`badge${tone ? ` badge-${tone}` : ""}`}>{children}</span>;
}

export default function App() {
  const [state, setState] = useState<AppState>(loadState);
  const [market, setMarket] = useState<Instrument[]>(seedMarket);
  const [page, setPage] = useState<Page>("dashboard");
  const [selected, setSelected] = useState("EUR/USD");
  const [navOpen, setNavOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const lastOrderAt = useRef(0);

  useEffect(() => saveState(state), [state]);

  useEffect(() => {
    document.documentElement.dataset.theme = state.settings.theme;
    document.documentElement.dataset.lite = state.settings.lite ? "on" : "off";
  }, [state.settings]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const timer = setInterval(() => setMarket((m) => tickMarket(m)), 2500);
    return () => clearInterval(timer);
    }, []);


  const bySymbol = useMemo(() => {
    const map: Record<string, Instrument> = {};
    for (const inst of market) map[inst.symbol] = inst;
    return map;
  }, [market]);

  function addAlert(symbol: string, level: number): string | null {
    const inst = bySymbol[symbol];
    if (!inst) return "Unknown market.";
    if (!Number.isFinite(level) || level <= 0) return "Enter a price above zero.";
    if (Math.abs(level - inst.price) < Math.pow(10, -inst.digits) / 2) {
      return "That is the current price. Choose a level above or below it.";
    }
    const dir: PriceAlert["dir"] = level > inst.price ? "above" : "below";
    const alert: PriceAlert = { id: uid(), symbol, dir, price: level, at: Date.now() };
    setState((s) => {
      const keepFired = s.alerts.filter((a) => a.firedAt).slice(0, 19);
      const active = s.alerts.filter((a) => !a.firedAt);
      return {
        ...s,
        alerts: [alert, ...active, ...keepFired],
        log: [
          logEntry(
            "alert",
            `Price alert set: ${symbol} ${dir} ${fmt(inst, level)}. The price is ${fmt(inst, inst.price)} now.`,
          ),
          ...s.log,
        ].slice(0, 250),
      };
    });
    setToast({ text: `Alert set: ${symbol} ${dir} ${fmt(inst, level)}.`, ok: true });
    return null;
  }

  function removeAlert(id: string) {
    const a = state.alerts.find((x) => x.id === id);
    setState((s) => ({ ...s, alerts: s.alerts.filter((x) => x.id !== id) }));
    if (a) setToast({ text: `Alert removed for ${a.symbol}.`, ok: true });
  }

  function clearFiredAlerts() {
    setState((s) => ({ ...s, alerts: s.alerts.filter((a) => !a.firedAt) }));
  }

  function pushLog(kind: LogKind, text: string) {
    setState((s) => ({ ...s, log: [logEntry(kind, text), ...s.log].slice(0, 250) }));
  }

  // Stop Loss, Take Profit and pending order triggers run on every price tick.
  useEffect(() => {
    setState((s) => {
      let balance = s.balance;
      let changed = false;
      const logs = [...s.log];
      const open: Position[] = [];

      for (const p of s.positions) {
        const inst = bySymbol[p.symbol];
        if (!inst) {
          open.push(p);
          continue;
        }
        const price = inst.price;
        const hitSl = p.side === "buy" ? price <= p.sl : price >= p.sl;
        const hitTp = p.tp != null && (p.side === "buy" ? price >= p.tp : price <= p.tp);
        if (hitSl || hitTp) {
          const exit = hitTp ? (p.tp as number) : p.sl;
          const pnl = pnlOf({ ...p, entry: p.entry }, exit, inst);
          balance += pnl;
          changed = true;
          logs.unshift(
            logEntry(
              "trade",
              `${p.symbol} ${p.side.toUpperCase()} ${p.lots} lots closed at ${hitTp ? "Take Profit" : "Stop Loss"} ${fmt(inst, exit)}. Result ${money(pnl)}.`,
            ),
          );
        } else {
          open.push(p);
        }
      }

      const waiting: PendingOrder[] = [];
      for (const o of s.pending) {
        const inst = bySymbol[o.symbol];
        if (!inst) {
          waiting.push(o);
          continue;
        }
        const price = inst.price;
        let trigger = false;
        if (o.side === "buy") {
          trigger = o.kind === "limit" ? price <= o.price : price >= o.price;
        } else {
          trigger = o.kind === "limit" ? price >= o.price : price <= o.price;
        }
        if (trigger) {
          changed = true;
          if (open.length >= s.limits.maxPositions) {
            logs.unshift(logEntry("risk", `Pending ${o.symbol} order cancelled: position limit reached.`));
          } else {
            open.push({
              id: o.id,
              symbol: o.symbol,
              side: o.side,
              lots: o.lots,
              entry: o.price,
              sl: o.sl,
              tp: o.tp,
              openedAt: Date.now(),
            });
            logs.unshift(
              logEntry("trade", `Pending ${o.kind} order filled: ${o.side.toUpperCase()} ${o.lots} ${o.symbol} at ${fmt(inst, o.price)}.`),
            );
          }
        } else {
          waiting.push(o);
        }
      }

      const closedAdd: ClosedTrade[] = [];
      const roundAdd: RoundUp[] = [];

      for (const p of s.positions) {
        if (open.some((x) => x.id === p.id)) continue;
        const inst = bySymbol[p.symbol];
        if (!inst) continue;
        const price = inst.price;
        const hitTp = p.tp != null && (p.side === "buy" ? price >= p.tp : price <= p.tp);
        const exit = hitTp ? (p.tp as number) : p.sl;
        const pnl = pnlOf(p, exit, inst);
        closedAdd.push({ id: p.id, symbol: p.symbol, side: p.side, lots: p.lots, pnl, reason: hitTp ? "target" : "stop", at: Date.now() });
        const ru = roundUpOf(pnl);
        if (ru > 0) roundAdd.push({ id: uid(), at: Date.now(), amount: ru, from: p.symbol });
      }

      if (!changed) return s;
      return {
        ...s,
        balance,
        positions: open,
        pending: waiting,
        closed: [...closedAdd, ...s.closed].slice(0, 300),
        roundUps: [...roundAdd, ...s.roundUps].slice(0, 300),
        log: logs.slice(0, 250),
      };
    });
  }, [market, bySymbol]);

  // Price alerts fire once, on the first tick that reaches the level.
  useEffect(() => {
    const hits = state.alerts
      .filter((a) => !a.firedAt)
      .flatMap((a) => {
        const inst = bySymbol[a.symbol];
        if (!inst) return [];
        const reached = a.dir === "above" ? inst.price >= a.price : inst.price <= a.price;
        return reached ? [{ alert: a, inst }] : [];
      });
    if (hits.length === 0) return;
    const at = Date.now();
    setState((s) => ({
      ...s,
      alerts: s.alerts.map((a) => {
        const hit = hits.find((h) => h.alert.id === a.id);
        return hit ? { ...a, firedAt: at, firedPrice: hit.inst.price } : a;
      }),
      log: [
        ...hits.map((h) =>
          logEntry(
            "alert",
            `ALERT: ${h.alert.symbol} reached ${fmt(h.inst, h.alert.price)} (it moved ${h.alert.dir} the level). Price is ${fmt(h.inst, h.inst.price)} now.`,
          ),
        ),
        ...s.log,
      ].slice(0, 250),
    }));
    const first = hits[0];
    setToast({
      text: `ALERT: ${first.alert.symbol} reached ${fmt(first.inst, first.alert.price)}. Price is ${fmt(first.inst, first.inst.price)} now.`,
      ok: true,
    });
  }, [market, state.alerts, bySymbol]);

  const floating = state.positions.reduce((sum, p) => {
    const inst = bySymbol[p.symbol];
    return inst ? sum + pnlOf(p, inst.price, inst) : sum;
  }, 0);
  const equity = state.balance + floating;
  const openRisk = state.positions.reduce((sum, p) => {
    const inst = bySymbol[p.symbol];
    if (!inst) return sum;
    return sum + toPips(inst, p.entry - p.sl) * pipValue(inst, p.lots);
  }, 0);
  const drawdown = ((state.startBalance - equity) / state.startBalance) * 100;

  const nexaContext = [
    `Equity ${money(equity)}. Balance ${money(state.balance)}. Floating ${money(floating)}.`,
    `Money at risk ${money(openRisk)} (${equity > 0 ? ((openRisk / equity) * 100).toFixed(2) : "0"}% of equity).`,
    `Open positions ${state.positions.length} of ${state.limits.maxPositions}.`,
    state.positions.length
      ? `Positions: ${state.positions.map((p) => `${p.symbol} ${p.side} ${p.lots} lots, entry ${p.entry}, SL ${p.sl}`).join("; ")}.`
      : "No open position.",
    `Limits: ${state.limits.riskPerTrade}% risk per trade, ${state.limits.dailyLoss}% daily cap, ${state.limits.weeklyLoss}% weekly cap, ${state.limits.maxDrawdown}% max drawdown, min R:R ${state.limits.minRR}:1, max lot ${state.limits.maxLot}.`,
    `Trading halted: ${state.halted ? "yes" : "no"}. Closed trades: ${state.closed.length}.`,
    "Prices in this app are simulated.",
  ].join(" ");

  function placeOrder(draft: {
    symbol: string;
    side: Side;
    type: "market" | "limit" | "stop";
    lots: number;
    sl: number | null;
    tp: number | null;
    price: number;
  }): string | null {
    const inst = bySymbol[draft.symbol];
    if (!inst) return "Unknown market.";
    if (Date.now() - lastOrderAt.current < 900) {
      return "Please wait a moment before you send the next order.";
    }
    lastOrderAt.current = Date.now();
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const todayPnl = state.closed.filter((c) => c.at >= dayStart.getTime()).reduce((a, c) => a + c.pnl, 0);
    const dayLossPct = todayPnl < 0 && equity > 0 ? (-todayPnl / equity) * 100 : 0;
    if (dayLossPct >= state.limits.dailyLoss) {
      const msg = `Today's loss is ${dayLossPct.toFixed(2)}% of equity. The daily cap is ${state.limits.dailyLoss}%. New orders are blocked until tomorrow.`;
      setToast({ text: msg, ok: false });
      pushLog("risk", `Order blocked: ${msg}`);
      return msg;
    }
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const weekPnl = state.closed.filter((c) => c.at >= weekAgo).reduce((a, c) => a + c.pnl, 0);
    const weekLossPct = weekPnl < 0 && equity > 0 ? (-weekPnl / equity) * 100 : 0;
    if (weekLossPct >= state.limits.weeklyLoss) {
      const msg = `This week's loss is ${weekLossPct.toFixed(2)}% of equity. The weekly cap is ${state.limits.weeklyLoss}%. New orders are blocked.`;
      setToast({ text: msg, ok: false });
      pushLog("risk", `Order blocked: ${msg}`);
      return msg;
    }
    if (drawdown >= state.limits.maxDrawdown) {
      const msg = `Drawdown is ${drawdown.toFixed(2)}%. Your cap is ${state.limits.maxDrawdown}%. New orders are blocked.`;
      setToast({ text: msg, ok: false });
      pushLog("risk", `Order blocked: ${msg}`);
      return msg;
    }
    const basePrice = draft.type === "market" ? inst.price : draft.price;
    const check = checkOrder(
      { symbol: draft.symbol, side: draft.side, lots: draft.lots, stopLoss: draft.sl, takeProfit: draft.tp, entry: basePrice },
      inst,
      equity,
      state.limits,
      state.positions.length + state.pending.length,
      state.halted,
    );
    if (!check.ok) {
      setToast({ text: check.problems[0], ok: false });
      pushLog("risk", `Order blocked: ${check.problems[0]}`);
      return check.problems[0];
    }
    if (draft.type === "market") {
      const pos: Position = {
        id: uid(),
        symbol: draft.symbol,
        side: draft.side,
        lots: draft.lots,
        entry: inst.price,
        sl: draft.sl as number,
        tp: draft.tp,
        openedAt: Date.now(),
      };
      setState((s) => ({
        ...s,
        positions: [...s.positions, pos],
        log: [
          logEntry(
            "trade",
            `Opened ${draft.side.toUpperCase()} ${draft.lots} ${draft.symbol} at ${fmt(inst, inst.price)}. Risk ${money(check.riskMoney)} (${check.riskPct.toFixed(2)}%), SL ${fmt(inst, draft.sl as number)}${draft.tp ? `, TP ${fmt(inst, draft.tp)}` : ""}.`,
          ),
          ...s.log,
        ],
      }));
      setToast({ text: `Order filled. Risk is ${money(check.riskMoney)}.`, ok: true });
    } else {
      const pending: PendingOrder = {
        id: uid(),
        symbol: draft.symbol,
        side: draft.side,
        kind: draft.type,
        price: draft.price,
        lots: draft.lots,
        sl: draft.sl as number,
        tp: draft.tp,
        createdAt: Date.now(),
      };
      setState((s) => ({
        ...s,
        pending: [...s.pending, pending],
        log: [
          logEntry(
            "trade",
            `Queued ${draft.type} ${draft.side.toUpperCase()} ${draft.lots} ${draft.symbol} at ${fmt(inst, draft.price)} with Stop Loss ${fmt(inst, draft.sl as number)}.`,
          ),
          ...s.log,
        ],
      }));
      setToast({ text: "Pending order queued with a protected Stop Loss.", ok: true });
    }
    return null;
  }

  function closePosition(id: string) {
    const p = state.positions.find((x) => x.id === id);
    if (!p) return;
    const inst = bySymbol[p.symbol];
    if (!inst) return;
    const pnl = pnlOf(p, inst.price, inst);
    const ru = roundUpOf(pnl);
    setState((s) => ({
      ...s,
      balance: s.balance + pnl,
      positions: s.positions.filter((x) => x.id !== id),
      closed: [{ id: p.id, symbol: p.symbol, side: p.side, lots: p.lots, pnl, reason: "manual" as const, at: Date.now() }, ...s.closed].slice(0, 300),
      roundUps: ru > 0 ? [{ id: uid(), at: Date.now(), amount: ru, from: p.symbol }, ...s.roundUps].slice(0, 300) : s.roundUps,
      log: [
        logEntry("trade", `${p.symbol} ${p.side.toUpperCase()} closed by hand at ${fmt(inst, inst.price)}. Result ${money(pnl)}.`),
        ...s.log,
      ],
    }));
    setToast({ text: `Position closed. ${pnl >= 0 ? "Profit" : "Loss"} ${money(Math.abs(pnl))}.`, ok: true });
  }

  function modifyPosition(id: string, sl: number, tp: number | null) {
    const p = state.positions.find((x) => x.id === id);
    const inst = p ? bySymbol[p.symbol] : null;
    if (!p || !inst) return;
    const price = inst.price;
    if (p.side === "buy" && sl >= price) {
      setToast({ text: "For a BUY, the Stop Loss must stay below the price.", ok: false });
      return;
    }
    if (p.side === "sell" && sl <= price) {
      setToast({ text: "For a SELL, the Stop Loss must stay above the price.", ok: false });
      return;
    }
    setState((s) => ({
      ...s,
      positions: s.positions.map((x) => (x.id === id ? { ...x, sl, tp } : x)),
      log: [logEntry("risk", `${p.symbol} Stop Loss moved to ${fmt(inst, sl)}${tp ? `, Take Profit ${fmt(inst, tp)}` : ""}.`), ...s.log],
    }));
    setToast({ text: "Position updated.", ok: true });
  }

  function cancelPending(id: string) {
    const o = state.pending.find((x) => x.id === id);
    if (!o) return;
    setState((s) => ({
      ...s,
      pending: s.pending.filter((x) => x.id !== id),
      log: [logEntry("trade", `Pending ${o.symbol} ${o.kind} order cancelled by hand.`), ...s.log],
    }));
  }

  function setHalted(halted: boolean) {
    setState((s) => ({
      ...s,
      halted,
      pending: halted ? [] : s.pending,
      log: [
        logEntry(
          "risk",
          halted ? "EMERGENCY STOP: trading halted by user. Pending orders cleared." : "Trading halt lifted by user.",
        ),
        ...s.log,
      ],
    }));
    setToast({ text: halted ? "All trading stopped. Open positions keep their Stop Loss." : "Trading is active again.", ok: true });
  }

  function updateLimits(limits: AppState["limits"]) {
    setState((s) => ({ ...s, limits, log: [logEntry("risk", "Risk limits updated."), ...s.log] }));
    setToast({ text: "Risk limits saved.", ok: true });
  }

  function resetDemo() {
    setState((s) => ({ ...initialState(), decisions: s.decisions, settings: s.settings }));
    setToast({ text: "Practice account reset to $10,000.", ok: true });
  }

  function addTrack(t: Track) {
    setState((s) => ({ ...s, tracks: [t, ...s.tracks], log: [logEntry("system", `Music track saved: ${t.name}.`), ...s.log] }));
    setToast({ text: `Saved "${t.name}" to your music library.`, ok: true });
  }

  function addProject(p: Project) {
    setState((s) => ({ ...s, projects: [p, ...s.projects], log: [logEntry("system", `File saved: ${p.name} (${p.kind}).`), ...s.log] }));
    setToast({ text: `Saved "${p.name}" to My Files.`, ok: true });
  }

  function addSite(site: SavedSite) {
    setState((s) => ({ ...s, sites: [site, ...s.sites], log: [logEntry("system", `Web page saved: ${site.name}.`), ...s.log] }));
    setToast({ text: `Page "${site.name}" saved. Download it to host for free.`, ok: true });
  }

  function addStrategy(st: Strategy) {
    setState((s) => ({ ...s, strategies: [st, ...s.strategies], log: [logEntry("system", `Strategy saved: ${st.name} on ${st.symbol}.`), ...s.log] }));
    setToast({ text: "Strategy saved.", ok: true });
  }

  function setSettings(patch: Partial<AppState["settings"]>) {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  }

  function saveDecision(a: Analysis) {
    const d: Decision = { id: uid(), at: Date.now(), ...a };
    setState((s) => ({
      ...s,
      decisions: [d, ...s.decisions].slice(0, 50),
      log: [logEntry("ai", `AI study saved for ${a.symbol}: ${a.bias} (score ${a.score}).`), ...s.log],
    }));
    setToast({ text: "Study saved to your decision log.", ok: true });
  }

  function goto(pageId: Page, symbol?: string) {
    if (symbol) setSelected(symbol);
    setPage(pageId);
    setNavOpen(false);
  }

  const title = NAV.find((n) => n.id === page)?.label ?? "Dashboard";

  return (
    <div className="app">
      <aside className={`sidebar${navOpen ? " open" : ""}`}>
        <div className="brand">
          <div className="logo">OO</div>
          <div>
            <strong>ONYE OBODO</strong>
            <span>FOREX · AI · RISK</span>
          </div>
        </div>
        <nav>
          {NAV_GROUPS.map((g) => (
            <div key={g.title} className="nav-group">
              <span className="nav-title">{g.title}</span>
              {g.items.map((n) => (
                <button
                  key={n.id}
                  className={`nav-btn${page === n.id ? " active" : ""}`}
                  onClick={() => goto(n.id)}
                >
                  <span className="nav-icon">{n.icon}</span>
                  {n.label}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <div className={`pill ${state.halted ? "pill-stop" : "pill-live"}`}>
            {state.halted ? "TRADING HALTED" : "SAFE PRACTICE ACTIVE"}
          </div>
          <small>Virtual money only. No broker is connected.</small>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setNavOpen((v) => !v)} aria-label="Menu">
            ☰
          </button>
          <div>
            <span className="crumb">ONYE OBODO / {title}</span>
            <h1>{title}</h1>
          </div>
          <div className="top-right">
            <span className={`pill ${state.mode === "demo" ? "pill-live" : ""}`}>
              {state.mode === "demo" ? "DEMO MODE" : "ANALYSIS ONLY"}
            </span>
            <button
              className={`pill toggle${state.settings.lite ? " on" : ""}`}
              onClick={() => setSettings({ lite: !state.settings.lite })}
              title="Lite mode loads one screen at a time. It is faster on a phone."
            >
              {state.settings.lite ? "LITE ON" : "FULL"}
            </button>
            <button
              className="icon-btn"
              title="Switch light and dark"
              onClick={() => setSettings({ theme: state.settings.theme === "dark" ? "light" : "dark" })}
            >
              {state.settings.theme === "dark" ? "☀" : "☾"}
            </button>
            <button className="icon-btn" title="Share and install" onClick={() => setShareOpen(true)}>⇪</button>
            <button className="btn danger small" onClick={() => setHalted(!state.halted)}>
              {state.halted ? "Lift Stop" : "STOP ALL TRADING"}
            </button>
          </div>
        </header>

        {state.halted ? (
          <div className="halt-banner">Emergency stop is on. New orders are blocked until you lift it.</div>
        ) : null}

        {toast ? <div className={`toast ${toast.ok ? "toast-ok" : "toast-bad"}`}>{toast.text}</div> : null}

        {shareOpen ? <SharePanel onClose={() => setShareOpen(false)} /> : null}

        <main className="content">
          <Suspense fallback={<div className="card"><p className="muted">Opening this screen…</p></div>}>
          {page === "dashboard" && (
            <Dashboard
              state={state}
              market={market}
              equity={equity}
              floating={floating}
              openRisk={openRisk}
              onGoto={goto}
              onRunBriefing={() => {
                const best = [...market]
                  .map((i) => ({ inst: i, a: analyse(i) }))
                  .sort((a, b) => b.a.score - a.a.score)[0];
                saveDecision(best.a);
              }}
            />
          )}
          {page === "terminal" && (
            <Terminal
              state={state}
              bySymbol={bySymbol}
              selected={selected}
              setSelected={setSelected}
              equity={equity}
              onOrder={placeOrder}
              onClose={closePosition}
              onModify={modifyPosition}
              onCancel={cancelPending}
            />
          )}
          {page === "markets" && (
            <Markets
              market={market}
              alerts={state.alerts}
              onAddAlert={addAlert}
              onRemoveAlert={removeAlert}
              onClearFired={clearFiredAlerts}
              onPick={(s) => goto("terminal", s)}
            />
          )}
          {page === "ai" && (
            <AiCentre market={market} selected={selected} setSelected={setSelected} decisions={state.decisions} onSave={saveDecision} />
          )}
          {page === "nexa" && (
            <Nexa chats={state.chats} onChange={(chats) => setState((s) => ({ ...s, chats }))} context={nexaContext} />
          )}
          {page === "risk" && (
            <Risk
              state={state}
              equity={equity}
              floating={floating}
              openRisk={openRisk}
              drawdown={drawdown}
              onLimits={updateLimits}
              onHalt={setHalted}
              onReset={resetDemo}
            />
          )}
          {page === "activity" && <Activity state={state} />}
          {page === "strategy" && (
            <StrategyLab
              market={market}
              strategies={state.strategies}
              onSave={addStrategy}
              onDelete={(id) => setState((s) => ({ ...s, strategies: s.strategies.filter((x) => x.id !== id) }))}
            />
          )}
          {page === "custody" && (
            <Custody
              roundUps={state.roundUps}
              closed={state.closed}
              onReset={() => setState((s) => ({ ...s, roundUps: [] }))}
            />
          )}
          {page === "tools" && <Tools market={market} equity={equity} riskPct={state.limits.riskPerTrade} />}
          {page === "chats" && (
            <SavedChats
              chats={state.chats}
              onDelete={(id) => setState((s) => ({ ...s, chats: s.chats.filter((c) => c.id !== id) }))}
              onRename={(id, title) => setState((s) => ({ ...s, chats: s.chats.map((c) => (c.id === id ? { ...c, title } : c)) }))}
              onOpen={() => goto("nexa")}
            />
          )}
          {page === "browser" && <SmartBrowser />}
          {page === "deploy" && (
            <DeployHost
              sites={state.sites}
              onSave={addSite}
              onDelete={(id) => setState((s) => ({ ...s, sites: s.sites.filter((x) => x.id !== id) }))}
            />
          )}
          {page === "music" && <MusicStudio onSave={addTrack} />}
          {page === "library" && (
            <MusicLibrary tracks={state.tracks} onDelete={(id) => setState((s) => ({ ...s, tracks: s.tracks.filter((t) => t.id !== id) }))} />
          )}
          {page === "builder" && <SiteBuilder onSave={addProject} onSite={addSite} />}
          {page === "media" && <MediaDesk onSave={addProject} />}
          {page === "art" && <CoverArt onSave={addProject} />}
          {page === "storyboard" && <Storyboard onSave={addProject} />}
          {page === "video" && <VideoMaker onSave={addProject} />}
          {page === "voice" && <Voice />}
          {page === "files" && (
            <Files
              projects={state.projects}
              tracksCount={state.tracks.length}
              sitesCount={state.sites.length}
              state={state}
              onDelete={(id) => setState((s) => ({ ...s, projects: s.projects.filter((p) => p.id !== id) }))}
            />
          )}
          {page === "credits" && <Credits state={state} />}
          {page === "engines" && <Engines marketLive={false} onCheck={() => undefined} />}
          {page === "about" && (
            <About
              onReset={() => setState(() => initialState())}
              onRecover={() => setState(loadState())}
            />
          )}
          </Suspense>
        </main>
      </div>
    </div>
  );
}

/* ------------------------------ Share panel ----------------------------- */

function SharePanel({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const link = typeof window !== "undefined" ? window.location.href : "";

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="card-head">
          <h2>Share &amp; Install</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>
        <p className="muted">One link opens the whole app on a phone, tablet or computer.</p>
        <div className="row">
          <input className="search grow" value={link} readOnly onFocus={(e) => e.currentTarget.select()} />
          <button
            className="btn primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
        <div className="row wrap">
          <button
            className="btn"
            onClick={() => {
              if (navigator.share) void navigator.share({ title: "ONYE OBODO", url: link }).catch(() => undefined);
              else void navigator.clipboard?.writeText(link).catch(() => undefined);
            }}
          >
            Share with apps
          </button>
          <a className="btn ghost" href={link} target="_blank" rel="noreferrer">Open in new tab ↗</a>
        </div>
        <hr />
        <h3>Install on your phone</h3>
        <ol className="steps-list">
          <li>Open the link in Chrome on Android, or Safari on iPhone.</li>
          <li>Tap the browser menu.</li>
          <li>Tap "Add to Home screen" or "Install app".</li>
        </ol>
        <p className="notice">The app keeps your data on your device. It works offline for the trading desk and the studios after the first load.</p>
      </div>
    </div>
  );
}

/* ------------------------------- Dashboard ------------------------------ */

function Dashboard(props: {
  state: AppState;
  market: Instrument[];
  equity: number;
  floating: number;
  openRisk: number;
  onGoto: (p: Page, s?: string) => void;
  onRunBriefing: () => void;
}) {
  const { state, market, equity, floating, openRisk, onGoto, onRunBriefing } = props;
  const now = new Date();
  const s = sessions(now);
  const active = s.filter((x) => x.open).map((x) => x.name);
  const top = [...market].sort((a, b) => b.change - a.change)[0];
  const low = [...market].sort((a, b) => a.change - b.change)[0];
  const steps = [
    { title: "Start the $10,000 practice account", done: state.balance > 0, hint: "Your virtual balance is ready." },
    { title: "Review your safety limits", done: state.limits.riskPerTrade <= 1, hint: `Risk per trade is ${state.limits.riskPerTrade}%.` },
    { title: "Run an AI market study", done: state.decisions.length > 0, hint: "Get a plain-English read before you trade." },
    { title: "Place a protected order", done: state.positions.length > 0 || state.log.some((l) => l.text.startsWith("Opened")), hint: "Every order needs a Stop Loss." },
  ];
  const doneCount = steps.filter((x) => x.done).length;

  return (
    <div className="stack">
      <section className="grid-4">
        <Stat label="Account equity" value={money(equity)} hint={`Balance ${money(state.balance)}`} />
        <Stat label="Open profit / loss" value={money(floating)} tone={floating >= 0 ? "pos" : "neg"} hint={`${state.positions.length} open position${state.positions.length === 1 ? "" : "s"}`} />
        <Stat label="Money at risk" value={money(openRisk)} tone={openRisk > equity * 0.03 ? "warn" : undefined} hint={`${((openRisk / equity) * 100).toFixed(2)}% of equity`} />
        <Stat label="Sessions open" value={active.length ? active.join(", ") : "None"} hint="FX spot pauses at weekends" />
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Guided Trader Setup</h2>
          <Badge tone={doneCount === 4 ? "pos" : "muted"}>{doneCount}/4 complete</Badge>
        </div>
        <p className="muted">Four steps with no coding and no API keys. Each step teaches one safety habit.</p>
        <div className="steps">
          {steps.map((st, i) => (
            <button key={st.title} className={`step${st.done ? " done" : ""}`} onClick={() => onGoto(i === 2 ? "ai" : i === 3 ? "terminal" : "risk")}>
              <span className="step-num">{st.done ? "✓" : `0${i + 1}`}</span>
              <span>
                <strong>{st.title}</strong>
                <small>{st.done ? "Done" : st.hint}</small>
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h2>Market snapshot</h2>
            <button className="link" onClick={() => onGoto("markets")}>All markets →</button>
          </div>
          <div className="snap-grid">
            {market.slice(0, 6).map((inst) => (
              <button key={inst.symbol} className="snap" onClick={() => onGoto("terminal", inst.symbol)}>
                <div className="snap-top">
                  <strong>{inst.symbol}</strong>
                  <span className={inst.change >= 0 ? "tone-pos" : "tone-neg"}>{inst.change >= 0 ? "+" : ""}{inst.change.toFixed(2)}%</span>
                </div>
                <span className="price">{fmt(inst, inst.price)}</span>
                <Sparkline data={inst.history} up={inst.change >= 0} />
              </button>
            ))}
          </div>
          <div className="movers">
            <span>Top gainer <b className="tone-pos">{top.symbol} +{top.change.toFixed(2)}%</b></span>
            <span>Top decliner <b className="tone-neg">{low.symbol} {low.change.toFixed(2)}%</b></span>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Risk snapshot</h2>
            <button className="link" onClick={() => onGoto("risk")}>Review limits →</button>
          </div>
          <div className="risk-lines">
            <div><span>Risk per trade</span><b>{state.limits.riskPerTrade}%</b></div>
            <div><span>Daily loss cap</span><b>{state.limits.dailyLoss}%</b></div>
            <div><span>Max open positions</span><b>{state.positions.length} / {state.limits.maxPositions}</b></div>
            <div><span>Max lot size</span><b>{state.limits.maxLot}</b></div>
            <div><span>Minimum reward-to-risk</span><b>{state.limits.minRR}:1</b></div>
          </div>
          <div className="notice">
            ONYE OBODO never holds your money. Prices here are simulated for practice, not live broker quotes.
          </div>
        </section>
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h2>Latest AI studies</h2>
            <button className="link" onClick={() => onGoto("ai")}>Open AI centre →</button>
          </div>
          {state.decisions.length === 0 ? (
            <div className="empty">
              No study yet. Run a market study to get a plain-English trend and risk check.
              <button className="btn small" onClick={onRunBriefing}>Run study now</button>
            </div>
          ) : (
            <ul className="decision-list">
              {state.decisions.slice(0, 3).map((d) => (
                <li key={d.id}>
                  <div>
                    <strong>{d.symbol}</strong> <Badge tone={d.bias === "Bullish" ? "pos" : d.bias === "Bearish" ? "neg" : "muted"}>{d.bias}</Badge>
                    <small>{timeLabel(d.at)} · score {d.score}</small>
                  </div>
                  <p>{d.summary}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Recent activity</h2>
            <button className="link" onClick={() => onGoto("activity")}>Full log →</button>
          </div>
          <ul className="log-list slim">
            {state.log.slice(0, 5).map((l) => (
              <li key={l.id}>
                <span className={`dot dot-${l.kind}`} />
                <div>
                  <p>{l.text}</p>
                  <small>{timeLabel(l.at)}</small>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card sessions">
        <div className="card-head"><h2>Global sessions</h2><span className="muted">{now.toISOString().slice(11, 16)} UTC</span></div>
        <div className="session-row">
          {s.map((x) => (
            <div key={x.name} className={`session${x.open ? " on" : ""}`}>
              <strong>{x.name}</strong>
              <small>{x.hours}</small>
              <Badge tone={x.open ? "pos" : "muted"}>{x.open ? "Open" : "Closed"}</Badge>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* -------------------------------- Terminal ------------------------------ */

function Terminal(props: {
  state: AppState;
  bySymbol: Record<string, Instrument>;
  selected: string;
  setSelected: (s: string) => void;
  equity: number;
  onOrder: (d: { symbol: string; side: Side; type: "market" | "limit" | "stop"; lots: number; sl: number | null; tp: number | null; price: number }) => string | null;
  onClose: (id: string) => void;
  onModify: (id: string, sl: number, tp: number | null) => void;
  onCancel: (id: string) => void;
}) {
  const { state, bySymbol, selected, setSelected, equity, onOrder, onClose, onModify, onCancel } = props;
  const inst = bySymbol[selected];
  const [side, setSide] = useState<Side>("buy");
  const [type, setType] = useState<"market" | "limit" | "stop">("market");
  const [lots, setLots] = useState("0.10");
  const [limitPrice, setLimitPrice] = useState("");
  const [sl, setSl] = useState("");
  const [tp, setTp] = useState("");
  const [auto, setAuto] = useState(true);
  const [autoStop, setAutoStop] = useState("20");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!inst) return;
    setLimitPrice(fmt(inst, inst.price));
    setSl(fmt(inst, inst.price - (side === "buy" ? 1 : -1) * pipSize(inst) * 50));
    setTp(fmt(inst, inst.price + (side === "buy" ? 1 : -1) * pipSize(inst) * 100));
  }, [selected, side]);

  if (!inst) return null;

  const stopPips = Math.max(1, Number(autoStop) || 20);
  const riskLots = autoLots(equity, state.limits.riskPerTrade, stopPips, inst);
  const effectiveLots = Number(lots) || 0;
  const entryPrice = type === "market" ? inst.price : Number(limitPrice) || inst.price;
  const slNum = sl === "" ? null : Number(sl);
  const tpNum = tp === "" ? null : Number(tp);
  const check = checkOrder(
    { symbol: selected, side, lots: effectiveLots, stopLoss: slNum, takeProfit: tpNum, entry: entryPrice },
    inst,
    equity,
    state.limits,
    state.positions.length + state.pending.length,
    state.halted,
  );

  function applyAuto() {
    const n = autoLots(equity, state.limits.riskPerTrade, stopPips, inst!);
    setLots(String(Math.max(0.01, n)));
    setSl(fmt(inst!, inst!.price - (side === "buy" ? 1 : -1) * pipSize(inst!) * stopPips));
    setTp(fmt(inst!, inst!.price + (side === "buy" ? 1 : -1) * pipSize(inst!) * stopPips * state.limits.minRR));
  }

  return (
    <div className="stack">
      <section className="grid-2">
        <div className="card">
          <div className="card-head">
            <h2>New protected order</h2>
            <Badge tone="muted">Demo execution</Badge>
          </div>
          <label className="field">
            <span>Instrument</span>
            <select value={selected} onChange={(e) => setSelected(e.target.value)}>
              {Object.values(bySymbol).map((i) => (
                <option key={i.symbol} value={i.symbol}>{i.symbol} — {i.name}</option>
              ))}
            </select>
          </label>

          <div className="quote">
            <div><small>BID</small><strong className="tone-neg">{fmt(inst, inst.price - inst.spread * pipSize(inst) / 2)}</strong></div>
            <div className="spread">spread ≈ {inst.spread} pips</div>
            <div><small>ASK</small><strong className="tone-pos">{fmt(inst, inst.price + inst.spread * pipSize(inst) / 2)}</strong></div>
          </div>

          <div className="row">
            <button className={`btn ${side === "buy" ? "buy" : "ghost"}`} onClick={() => setSide("buy")}>BUY</button>
            <button className={`btn ${side === "sell" ? "sell" : "ghost"}`} onClick={() => setSide("sell")}>SELL</button>
          </div>

          <div className="row wrap">
            {(["market", "limit", "stop"] as const).map((t) => (
              <button key={t} className={`chip${type === t ? " on" : ""}`} onClick={() => setType(t)}>
                {t === "market" ? "Market" : t === "limit" ? "Limit" : "Stop"}
              </button>
            ))}
          </div>

          {type !== "market" && (
            <label className="field">
              <span>Trigger price</span>
              <input value={limitPrice} onChange={(e) => setLimitPrice(e.target.value)} inputMode="decimal" />
            </label>
          )}

          <div className="row">
            <label className="field grow">
              <span>Lots</span>
              <input value={lots} onChange={(e) => { setLots(e.target.value); setAuto(false); }} inputMode="decimal" />
            </label>
            <label className="field grow">
              <span>Auto Stop (pips)</span>
              <input value={autoStop} onChange={(e) => setAutoStop(e.target.value)} inputMode="numeric" />
            </label>
            <button className="btn ghost small align-end" onClick={() => { setAuto(true); applyAuto(); }}>
              Use {auto ? "auto" : `${riskLots} lots`}
            </button>
          </div>

          <div className="row">
            <label className="field grow">
              <span>Hard Stop Loss *</span>
              <input value={sl} onChange={(e) => setSl(e.target.value)} inputMode="decimal" />
            </label>
            <label className="field grow">
              <span>Take Profit</span>
              <input value={tp} onChange={(e) => setTp(e.target.value)} inputMode="decimal" />
            </label>
          </div>

          <div className={`precheck ${check.ok ? "ok" : "bad"}`}>
            <div className="precheck-head">
              <strong>{check.ok ? "Ready to submit" : "Order blocked"}</strong>
              <span>
                Risk {money(check.riskMoney)} ({check.riskPct.toFixed(2)}%)
                {check.rr != null ? ` · R:R ${check.rr.toFixed(2)}:1` : ""}
              </span>
            </div>
            {check.problems.map((p) => <p key={p}>✕ {p}</p>)}
            {check.warnings.map((w) => <p key={w} className="warn-text">! {w}</p>)}
          </div>

          <button
            className="btn primary block"
            disabled={!check.ok || sent}
            onClick={() => {
              onOrder({ symbol: selected, side, type, lots: effectiveLots, sl: slNum, tp: tpNum, price: entryPrice });
              setSent(true);
              window.setTimeout(() => setSent(false), 1200);
            }}
          >
            {sent
              ? "Order sent…"
              : type === "market"
                ? `Execute Protected ${side === "buy" ? "BUY" : "SELL"}`
                : `Queue Protected ${type.toUpperCase()} ${side.toUpperCase()}`}
          </button>
        </div>

        <div className="stack">
          <section className="card">
            <div className="card-head">
              <h2>Open positions</h2>
              <Badge tone="muted">{state.positions.length} / {state.limits.maxPositions}</Badge>
            </div>
            {state.positions.length === 0 ? (
              <p className="empty">No open positions. Submit a protected order on the left.</p>
            ) : (
              <ul className="position-list">
                {state.positions.map((p) => (
                  <PositionRow key={p.id} p={p} inst={bySymbol[p.symbol]} onClose={onClose} onModify={onModify} />
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="card-head"><h2>Pending orders</h2><Badge tone="muted">{state.pending.length}</Badge></div>
            {state.pending.length === 0 ? (
              <p className="empty">No pending limit or stop orders.</p>
            ) : (
              <ul className="plain-list">
                {state.pending.map((o) => (
                  <li key={o.id}>
                    <div>
                      <strong>{o.symbol}</strong> {o.side.toUpperCase()} {o.kind} · {o.lots} lots at {fmt(bySymbol[o.symbol], o.price)}
                      <small>SL {fmt(bySymbol[o.symbol], o.sl)}{o.tp ? ` · TP ${fmt(bySymbol[o.symbol], o.tp)}` : ""}</small>
                    </div>
                    <button className="link danger-text" onClick={() => onCancel(o.id)}>Cancel</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </section>
    </div>
  );
}

function PositionRow(props: {
  p: Position;
  inst: Instrument;
  onClose: (id: string) => void;
  onModify: (id: string, sl: number, tp: number | null) => void;
}) {
  const { p, inst, onClose, onModify } = props;
  const [edit, setEdit] = useState(false);
  const [sl, setSl] = useState(fmt(inst, p.sl));
  const [tp, setTp] = useState(p.tp ? fmt(inst, p.tp) : "");
  const pnl = pnlOf(p, inst.price, inst);
  const pips = toPips(inst, inst.price - p.entry) * (p.side === "buy" ? 1 : -1);

  useEffect(() => {
    setSl(fmt(inst, p.sl));
    setTp(p.tp ? fmt(inst, p.tp) : "");
  }, [p.sl, p.tp, inst]);

  return (
    <li className="position">
      <div className="position-top">
        <strong>{p.symbol}</strong>
        <Badge tone={p.side === "buy" ? "pos" : "neg"}>{p.side.toUpperCase()} {p.lots}</Badge>
        <span className={pnl >= 0 ? "tone-pos" : "tone-neg"}>{money(pnl)} <small>({pips.toFixed(1)} pips)</small></span>
      </div>
      <div className="position-meta">
        Entry {fmt(inst, p.entry)} · Now {fmt(inst, inst.price)} · SL {fmt(inst, p.sl)} · TP {p.tp ? fmt(inst, p.tp) : "—"}
      </div>
      {edit ? (
        <div className="row">
          <label className="field grow"><span>Stop Loss</span><input value={sl} onChange={(e) => setSl(e.target.value)} inputMode="decimal" /></label>
          <label className="field grow"><span>Take Profit</span><input value={tp} onChange={(e) => setTp(e.target.value)} inputMode="decimal" /></label>
          <button className="btn small" onClick={() => { onModify(p.id, Number(sl), tp ? Number(tp) : null); setEdit(false); }}>Save</button>
        </div>
      ) : null}
      <div className="row">
        <button className="btn ghost small" onClick={() => setEdit((v) => !v)}>{edit ? "Cancel edit" : "Modify SL / TP"}</button>
        <button className="btn small danger" onClick={() => onClose(p.id)}>Close at market</button>
      </div>
    </li>
  );
}

/* --------------------------------- Markets ------------------------------ */

function BigChart({ data, up, digits }: { data: number[]; up: boolean; digits: number }) {
  const w = 640;
  const h = 170;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data
    .map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / span) * h}`)
    .join(" ");
  return (
    <div className="big-chart">
      <div className="chart-meta">
        <span>{max.toFixed(digits)}</span>
        <span>{min.toFixed(digits)}</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-label="Price chart">
        <polyline points={pts} fill="none" stroke={up ? "#36d399" : "#f87272"} strokeWidth="2" />
      </svg>
    </div>
  );
}

function Markets(props: {
  market: Instrument[];
  alerts: PriceAlert[];
  onAddAlert: (symbol: string, level: number) => string | null;
  onRemoveAlert: (id: string) => void;
  onClearFired: () => void;
  onPick: (s: string) => void;
}) {
  const { market, alerts, onAddAlert, onRemoveAlert, onClearFired, onPick } = props;
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<Group | "All">("All");
  const [sort, setSort] = useState<"change" | "rsi" | "price" | "name">("change");
  const [pick, setPick] = useState<string | null>(null);
  const [alertSymbol, setAlertSymbol] = useState("EUR/USD");
  const [level, setLevel] = useState("");
  const [err, setErr] = useState("");

  const alertInst = market.find((i) => i.symbol === alertSymbol) ?? market[0];
  const activeAlerts = alerts.filter((a) => !a.firedAt);
  const firedAlerts = alerts.filter((a) => a.firedAt);

  function submitAlert() {
    const msg = onAddAlert(alertSymbol, Number(level));
    setErr(msg ?? "");
    if (!msg) setLevel("");
  }

  const rows = market
    .filter(
      (i) =>
        (group === "All" || i.group === group) &&
        (i.symbol.toLowerCase().includes(q.toLowerCase()) || i.name.toLowerCase().includes(q.toLowerCase())),
    )
    .sort((a, b) => {
      if (sort === "name") return a.symbol.localeCompare(b.symbol);
      if (sort === "price") return b.price - a.price;
      if (sort === "rsi") return rsi(b.history) - rsi(a.history);
      return b.change - a.change;
    });

  const detail = market.find((i) => i.symbol === pick) ?? null;

  return (
    <div className="stack">
      <section className="card">
        <div className="card-head">
          <h2>Price alerts</h2>
          <div className="row">
            <Badge tone={activeAlerts.length ? "warn" : "muted"}>{activeAlerts.length} watching</Badge>
            {firedAlerts.length ? <button className="link" onClick={onClearFired}>Clear reached</button> : null}
          </div>
        </div>
        <div className="alert-form">
          <label className="field grow">
            <span>Market</span>
            <select value={alertSymbol} onChange={(e) => { setAlertSymbol(e.target.value); setErr(""); }}>
              {market.map((i) => <option key={i.symbol} value={i.symbol}>{i.symbol} — {i.name}</option>)}
            </select>
          </label>
          <label className="field grow">
            <span>Alert me when the price reaches</span>
            <input
              type="number"
              step={Math.pow(10, -alertInst.digits)}
              min="0"
              value={level}
              placeholder={alertInst.price.toFixed(alertInst.digits)}
              onChange={(e) => { setLevel(e.target.value); setErr(""); }}
              onKeyDown={(e) => { if (e.key === "Enter") submitAlert(); }}
            />
          </label>
          <button className="btn primary" onClick={submitAlert}>Set alert</button>
        </div>
        <p className="muted small">
          {alertInst.symbol} is {fmt(alertInst, alertInst.price)} now. A level above the price fires when the price rises to it. A level below fires when the price falls to it.
        </p>
        {err ? <p className="small tone-neg">{err}</p> : null}
        {alerts.length === 0 ? (
          <p className="empty">No alerts yet. Pick a market and type a level. The alert fires once, shows a clear message and is saved in the activity log.</p>
        ) : (
          <ul className="alert-list">
            {[...activeAlerts, ...firedAlerts].map((a) => {
              const inst = market.find((i) => i.symbol === a.symbol);
              if (!inst) return null;
              const gap = ((a.price - inst.price) / inst.price) * 100;
              return (
                <li key={a.id} className={`alert-row${a.firedAt ? " fired" : ""}`}>
                  <div className="alert-main">
                    <div>
                      <strong>{a.symbol}</strong>{" "}
                      <span className={a.dir === "above" ? "tone-pos" : "tone-neg"}>
                        {a.dir === "above" ? "↑ above" : "↓ below"} {fmt(inst, a.price)}
                      </span>
                    </div>
                    <small>
                      {a.firedAt
                        ? `Reached ${timeLabel(a.firedAt)} at ${fmt(inst, a.firedPrice ?? inst.price)}`
                        : `Price ${fmt(inst, inst.price)} · ${gap >= 0 ? "+" : ""}${gap.toFixed(2)}% away`}
                    </small>
                  </div>
                  <button className="link" onClick={() => onRemoveAlert(a.id)}>{a.firedAt ? "Clear" : "Cancel"}</button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {detail ? (
        <section className="card">
          <div className="card-head">
            <h2>{detail.symbol} <span className="muted small">{detail.name}</span></h2>
            <div className="row">
              <Badge tone={detail.change >= 0 ? "pos" : "neg"}>{detail.change >= 0 ? "+" : ""}{detail.change.toFixed(2)}%</Badge>
              <button className="link" onClick={() => setPick(null)}>Close</button>
            </div>
          </div>
          <BigChart data={detail.history.slice(-60)} up={detail.change >= 0} digits={detail.digits} />
          <div className="grid-4">
            <Stat label="Price" value={fmt(detail, detail.price)} />
            <Stat label="RSI" value={String(rsi(detail.history))} hint="14 period" />
            <Stat label="Spread" value={`${detail.spread} pips`} />
            <Stat label="Contract" value={String(detail.contract)} hint={`Pip = ${pipSize(detail)}`} />
          </div>
          <div className="row">
            <button className="btn primary" onClick={() => onPick(detail.symbol)}>Trade {detail.symbol}</button>
            <span className="muted small">Simulated prices. Not live quotes.</span>
          </div>
        </section>
      ) : null}

      <section className="card">
        <div className="card-head">
          <h2>Market screener</h2>
          <Badge tone="muted">{rows.length} instruments</Badge>
        </div>
        <div className="row">
          <input className="search grow" placeholder="Search a market" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="search" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="change">Sort: biggest move</option>
            <option value="rsi">Sort: highest RSI</option>
            <option value="price">Sort: highest price</option>
            <option value="name">Sort: name</option>
          </select>
        </div>
        <div className="row wrap">
          {(["All", ...GROUP_ORDER] as const).map((g) => (
            <button key={g} className={`chip${group === g ? " on" : ""}`} onClick={() => setGroup(g as Group | "All")}>{g}</button>
          ))}
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Market</th><th>Price</th><th>Change</th><th>RSI</th><th>Trend</th><th /></tr>
            </thead>
            <tbody>
              {rows.map((i) => {
                const r = rsi(i.history);
                return (
                  <tr key={i.symbol} className={pick === i.symbol ? "row-on" : ""}>
                    <td><button className="row-name" onClick={() => { setPick(i.symbol); setAlertSymbol(i.symbol); }}><strong>{i.symbol}</strong><small>{i.name}</small></button></td>
                    <td className="num">{fmt(i, i.price)}</td>
                    <td className={`num ${i.change >= 0 ? "tone-pos" : "tone-neg"}`}>{i.change >= 0 ? "+" : ""}{i.change.toFixed(2)}%</td>
                    <td className="num">{r}</td>
                    <td><Sparkline data={i.history} up={i.change >= 0} /></td>
                    <td><button className="btn ghost small" onClick={() => onPick(i.symbol)}>Trade</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="muted small">Prices are simulated for practice. Tap a market name to see its chart and set a price alert.</p>
      </section>
    </div>
  );
}

/* ------------------------------ AI Centre ------------------------------- */

function AiCentre(props: {
  market: Instrument[];
  selected: string;
  setSelected: (s: string) => void;
  decisions: Decision[];
  onSave: (a: Analysis) => void;
}) {
  const { market, selected, setSelected, decisions, onSave } = props;
  const inst = market.find((i) => i.symbol === selected) ?? market[0];
  const [result, setResult] = useState<Analysis | null>(null);
  const [checks, setChecks] = useState<boolean[]>([false, false, false, false, false, false]);

  const checklist = [
    "I know where my Stop Loss sits and why.",
    "My risk on this trade is 1% of equity or less.",
    "The reward is at least 1.5 times the risk.",
    "No high-impact news is due in the next hour.",
    "I am not revenge trading after a loss.",
    "I can accept this loss without changing my plan.",
  ];

  return (
    <div className="grid-2">
      <section className="card">
        <div className="card-head"><h2>Run a market study</h2><Badge tone="muted">Rule-based advisory</Badge></div>
        <p className="muted">
          This engine reads price, short-term trend and RSI from the simulated feed. It is not a live AI model and it does not predict the market.
        </p>
        <label className="field">
          <span>Instrument</span>
          <select value={selected} onChange={(e) => { setSelected(e.target.value); setResult(null); }}>
            {market.map((i) => <option key={i.symbol} value={i.symbol}>{i.symbol} — {i.name}</option>)}
          </select>
        </label>
        <div className="row">
          <button className="btn primary grow" onClick={() => setResult(analyse(inst))}>Run study</button>
          <button className="btn ghost" disabled={!result} onClick={() => result && onSave(result)}>Save result</button>
        </div>

        {result ? (
          <div className="analysis">
            <div className="analysis-head">
              <h3>{result.symbol} <Badge tone={result.bias === "Bullish" ? "pos" : result.bias === "Bearish" ? "neg" : "muted"}>{result.bias}</Badge></h3>
              <span className="score">Confidence {result.score}/100</span>
            </div>
            <p>{result.summary}</p>
            <ul>{result.watch.map((w) => <li key={w}>{w}</li>)}</ul>
            <small>Advisory only. You make the final decision.</small>
          </div>
        ) : (
          <p className="empty">Pick a market and run a study. You will get a bias, an RSI read and the risks to watch.</p>
        )}

        <hr />
        <h3>6-point discipline checklist</h3>
        <div className="checklist">
          {checklist.map((c, i) => (
            <label key={c} className="check">
              <input type="checkbox" checked={checks[i]} onChange={() => setChecks((v) => v.map((x, j) => (j === i ? !x : x)))} />
              <span>{c}</span>
            </label>
          ))}
        </div>
        <p className={`small ${checks.every(Boolean) ? "tone-pos" : "muted"}`}>
          {checks.every(Boolean) ? "All six checks pass. You may place the order with a Stop Loss." : `${checks.filter(Boolean).length} of 6 checks done.`}
        </p>
      </section>

      <section className="card">
        <div className="card-head"><h2>Decision log</h2><Badge tone="muted">{decisions.length}</Badge></div>
        {decisions.length === 0 ? (
          <p className="empty">Saved studies appear here with their bias and warnings.</p>
        ) : (
          <ul className="decision-list">
            {decisions.map((d) => (
              <li key={d.id}>
                <div>
                  <strong>{d.symbol}</strong>{" "}
                  <Badge tone={d.bias === "Bullish" ? "pos" : d.bias === "Bearish" ? "neg" : "muted"}>{d.bias}</Badge>
                  <small>{timeLabel(d.at)} · score {d.score}</small>
                </div>
                <p>{d.summary}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* --------------------------------- Risk --------------------------------- */

function Risk(props: {
  state: AppState;
  equity: number;
  floating: number;
  openRisk: number;
  drawdown: number;
  onLimits: (l: AppState["limits"]) => void;
  onHalt: (b: boolean) => void;
  onReset: () => void;
}) {
  const { state, equity, floating, openRisk, drawdown, onLimits, onHalt, onReset } = props;
  const [f, setF] = useState(state.limits);
  useEffect(() => setF(state.limits), [state.limits]);

  const fields: { key: keyof typeof f; label: string; step?: number }[] = [
    { key: "riskPerTrade", label: "Risk per trade (%)" },
    { key: "dailyLoss", label: "Daily loss cap (%)" },
    { key: "weeklyLoss", label: "Weekly loss cap (%)" },
    { key: "maxDrawdown", label: "Max drawdown (%)" },
    { key: "maxPositions", label: "Max open positions" },
    { key: "maxLeverage", label: "Max leverage" },
    { key: "maxLot", label: "Max lot size" },
    { key: "minRR", label: "Min reward-to-risk" },
  ];

  return (
    <div className="stack">
      <section className="grid-4">
        <Stat label="Equity" value={money(equity)} hint={`Floating ${money(floating)}`} tone={floating >= 0 ? "pos" : "neg"} />
        <Stat label="Open risk" value={money(openRisk)} hint={`${((openRisk / equity) * 100).toFixed(2)}% of equity`} />
        <Stat label="Drawdown" value={`${Math.max(0, drawdown).toFixed(2)}%`} tone={drawdown > 5 ? "neg" : undefined} hint={`Cap ${state.limits.maxDrawdown}%`} />
        <Stat label="Trading state" value={state.halted ? "HALTED" : "ACTIVE"} tone={state.halted ? "neg" : "pos"} hint="Emergency stop is manual" />
      </section>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h2>Safety limits</h2></div>
          <div className="form-grid">
            {fields.map((x) => (
              <label key={x.key} className="field">
                <span>{x.label}</span>
                <input
                  value={String(f[x.key])}
                  inputMode="decimal"
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setF((prev) => ({ ...prev, [x.key]: Number.isFinite(v) ? v : 0 }));
                  }}
                />
              </label>
            ))}
          </div>
          <div className="row">
            <button className="btn primary" onClick={() => onLimits(f)}>Save limits</button>
            <button className="btn ghost" onClick={() => setF({ ...DEFAULT_LIMITS })}>Restore defaults</button>
            <button className="btn ghost" onClick={() => setF((p) => ({ ...p, riskPerTrade: 0.5, dailyLoss: 1.5, weeklyLoss: 3, maxPositions: 2 }))}>
              Ultra-safe preset
            </button>
          </div>
          <p className="muted small">The engine checks each order against these limits before it is submitted.</p>
        </section>

        <section className="stack">
          <section className="card">
            <div className="card-head"><h2>Emergency control</h2></div>
            <p className="muted">The stop blocks every new order and clears pending orders. Open positions keep their Stop Loss.</p>
            <button className={`btn block ${state.halted ? "primary" : "danger"}`} onClick={() => onHalt(!state.halted)}>
              {state.halted ? "Lift trading halt" : "STOP ALL TRADING"}
            </button>
            <hr />
            <h3>Practice account</h3>
            <p className="muted">Reset the $10,000 virtual account. Your risk limits stay as they are.</p>
            <button className="btn ghost" onClick={onReset}>Reset practice account</button>
          </section>

          <section className="card">
            <div className="card-head"><h2>Position exposure</h2></div>
            {state.positions.length === 0 ? (
              <p className="empty">No open exposure.</p>
            ) : (
              <ul className="plain-list">
                {state.positions.map((p) => (
                  <li key={p.id}>
                    <div>
                      <strong>{p.symbol}</strong> {p.side.toUpperCase()} · {p.lots} lots
                      <small>Stop at {p.sl}</small>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>
      </div>
    </div>
  );
}

/* ------------------------------- Activity ------------------------------- */

function Activity({ state }: { state: AppState }) {
  const [filter, setFilter] = useState<LogKind | "all">("all");
  const rows = state.log.filter((l) => filter === "all" || l.kind === filter);
  return (
    <section className="card">
      <div className="card-head"><h2>Activity log</h2><Badge tone="muted">{rows.length} entries</Badge></div>
      <div className="row wrap">
                  {(["all", "trade", "risk", "alert", "ai", "system"] as const).map((k) => (
          <button key={k} className={`chip${filter === k ? " on" : ""}`} onClick={() => setFilter(k)}>{k}</button>
        ))}
      </div>
      <ul className="log-list">
        {rows.map((l) => (
          <li key={l.id}>
            <span className={`dot dot-${l.kind}`} />
            <div>
              <p>{l.text}</p>
              <small>{timeLabel(l.at)} · {l.kind}</small>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
