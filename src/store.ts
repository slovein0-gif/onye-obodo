import { DEFAULT_LIMITS, type Limits, type Side } from "./engine";

export type LogKind = "trade" | "risk" | "system" | "ai" | "alert";

export interface LogEntry {
  id: string;
  at: number;
  kind: LogKind;
  text: string;
}

export interface Position {
  id: string;
  symbol: string;
  side: Side;
  lots: number;
  entry: number;
  sl: number;
  tp: number | null;
  openedAt: number;
}

export interface PendingOrder {
  id: string;
  symbol: string;
  side: Side;
  kind: "limit" | "stop";
  price: number;
  lots: number;
  sl: number;
  tp: number | null;
  createdAt: number;
}

export interface ClosedTrade {
  id: string;
  symbol: string;
  side: Side;
  lots: number;
  pnl: number;
  reason: "stop" | "target" | "manual";
  at: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  at: number;
}

export interface Chat {
  id: string;
  title: string;
  at: number;
  messages: ChatMessage[];
}

export interface Decision {
  id: string;
  at: number;
  symbol: string;
  bias: string;
  score: number;
  summary: string;
  watch: string[];
}

export interface Track {
  id: string;
  name: string;
  preset: string;
  bpm: number;
  key: string;
  mood: string;
  at: number;
}

export interface Project {
  id: string;
  name: string;
  kind: "site" | "art" | "video" | "script" | "backup";
  body: string;
  at: number;
}

export interface SavedSite {
  id: string;
  name: string;
  html: string;
  at: number;
}

export interface Strategy {
  id: string;
  name: string;
  symbol: string;
  rule: "oversold" | "overbought" | "trend";
  riskPct: number;
  rr: number;
  trades: number;
  winRate: number;
  profitFactor: number;
  maxDd: number;
  at: number;
}

export interface RoundUp {
  id: string;
  at: number;
  amount: number;
  from: string;
}

export interface PriceAlert {
  id: string;
  symbol: string;
  dir: "above" | "below";
  price: number;
  at: number;
  firedAt?: number;
  firedPrice?: number;
}

export interface Settings {
  theme: "dark" | "light";
  lite: boolean;
}

export interface AppState {
  balance: number;
  startBalance: number;
  positions: Position[];
  pending: PendingOrder[];
  closed: ClosedTrade[];
  limits: Limits;
  halted: boolean;
  mode: "demo" | "analysis";
  log: LogEntry[];
  decisions: Decision[];
  chats: Chat[];
  tracks: Track[];
  projects: Project[];
  sites: SavedSite[];
  strategies: Strategy[];
  roundUps: RoundUp[];
  alerts: PriceAlert[];
  settings: Settings;
}

export const STORAGE_KEY = "onye-obodo-v1";
export const BACKUP_KEY = "onye-obodo-v1-backup";

export function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function defaultSettings(): Settings {
  const narrow = typeof window !== "undefined" && window.innerWidth < 820;
  return { theme: "dark", lite: narrow };
}

export function initialState(): AppState {
  const now = Date.now();
  return {
    balance: 10000,
    startBalance: 10000,
    positions: [],
    pending: [],
    closed: [],
    limits: { ...DEFAULT_LIMITS },
    halted: false,
    mode: "demo",
    log: [
      {
        id: uid(),
        at: now,
        kind: "system",
        text: "Practice account created with $10,000 virtual balance and default safety limits.",
      },
    ],
    decisions: [],
    chats: [],
    tracks: [],
    projects: [],
    sites: [],
    strategies: [],
    roundUps: [],
    alerts: [],
    settings: defaultSettings(),
  };
}

function merge(parsed: Partial<AppState>): AppState {
  const base = initialState();
  return {
    ...base,
    ...parsed,
    limits: { ...DEFAULT_LIMITS, ...(parsed.limits ?? {}) },
    settings: { ...base.settings, ...(parsed.settings ?? {}) },
    positions: parsed.positions ?? [],
    pending: parsed.pending ?? [],
    closed: parsed.closed ?? [],
    decisions: parsed.decisions ?? [],
    chats: parsed.chats ?? [],
    tracks: parsed.tracks ?? [],
    projects: parsed.projects ?? [],
    sites: parsed.sites ?? [],
    strategies: parsed.strategies ?? [],
    roundUps: parsed.roundUps ?? [],
    alerts: parsed.alerts ?? [],
    log: parsed.log ?? base.log,
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState();
    return merge(JSON.parse(raw) as Partial<AppState>);
  } catch {
    try {
      const backup = localStorage.getItem(BACKUP_KEY);
      if (backup) return merge(JSON.parse(backup) as Partial<AppState>);
    } catch {
      // The backup is broken too. Start clean.
    }
    return initialState();
  }
}

export function saveState(state: AppState): void {
  try {
    const text = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY, text);
    localStorage.setItem(BACKUP_KEY, text);
  } catch {
    // Storage can be full or blocked. The app keeps working in memory.
  }
}

export function logEntry(kind: LogKind, text: string): LogEntry {
  return { id: uid(), at: Date.now(), kind, text };
}

export function timeLabel(at: number): string {
  return new Date(at).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function roundUpOf(pnl: number): number {
  const abs = Math.abs(pnl);
  if (abs <= 0) return 0;
  return Math.round((Math.ceil(abs) - abs) * 100) / 100;
}
