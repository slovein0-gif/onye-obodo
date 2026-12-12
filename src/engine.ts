import type { Instrument } from "./market";
import { pipSize, rsi } from "./market";

export interface Limits {
  riskPerTrade: number;
  dailyLoss: number;
  weeklyLoss: number;
  maxDrawdown: number;
  maxPositions: number;
  maxLeverage: number;
  maxLot: number;
  minRR: number;
}

export const DEFAULT_LIMITS: Limits = {
  riskPerTrade: 1,
  dailyLoss: 3,
  weeklyLoss: 6,
  maxDrawdown: 10,
  maxPositions: 3,
  maxLeverage: 10,
  maxLot: 5,
  minRR: 1.5,
};

export type Side = "buy" | "sell";

export function pipValue(inst: Instrument, lots: number): number {
  return pipSize(inst) * inst.contract * lots;
}

export function autoLots(balance: number, riskPct: number, stopPips: number, inst: Instrument): number {
  if (stopPips <= 0) return 0;
  const riskMoney = (balance * riskPct) / 100;
  const perLot = pipValue(inst, 1) * stopPips;
  if (perLot <= 0) return 0;
  const raw = riskMoney / perLot;
  return Math.max(0, Math.floor(raw * 100) / 100);
}

export function toPips(inst: Instrument, distance: number): number {
  return Math.abs(distance) / pipSize(inst);
}

export interface OrderCheck {
  ok: boolean;
  problems: string[];
  warnings: string[];
  riskMoney: number;
  riskPct: number;
  rr: number | null;
}

export interface Draft {
  symbol: string;
  side: Side;
  lots: number;
  stopLoss: number | null;
  takeProfit: number | null;
  entry: number;
}

export function checkOrder(
  draft: Draft,
  inst: Instrument,
  balance: number,
  limits: Limits,
  openCount: number,
  halted: boolean,
): OrderCheck {
  const problems: string[] = [];
  const warnings: string[] = [];
  let riskMoney = 0;
  let rr: number | null = null;

  if (halted) problems.push("Trading is halted. Lift the emergency stop before you place an order.");
  if (!draft.lots || draft.lots <= 0) problems.push("Enter a lot size above zero.");
  if (draft.lots > limits.maxLot) problems.push(`Lot size is above the ${limits.maxLot} lot cap.`);
  if (openCount >= limits.maxPositions)
    problems.push(`You already hold ${openCount} positions. Close one first (limit ${limits.maxPositions}).`);
  if (draft.stopLoss == null) {
    problems.push("A Stop Loss is required on every order.");
  } else {
    const slDistance = Math.abs(draft.entry - draft.stopLoss);
    if (slDistance < pipSize(inst)) problems.push("Stop Loss is too close to the entry price.");
    if (draft.side === "buy" && draft.stopLoss >= draft.entry)
      problems.push("For a BUY, the Stop Loss must be below the entry price.");
    if (draft.side === "sell" && draft.stopLoss <= draft.entry)
      problems.push("For a SELL, the Stop Loss must be above the entry price.");
    riskMoney = toPips(inst, slDistance) * pipValue(inst, draft.lots);
    const riskPct = (riskMoney / balance) * 100;
    if (riskPct > limits.riskPerTrade + 0.0001)
      problems.push(
        `This order risks ${riskPct.toFixed(2)}% of the account. The limit is ${limits.riskPerTrade}% per trade.`,
      );
    if (draft.takeProfit != null) {
      const reward = Math.abs(draft.takeProfit - draft.entry);
      rr = reward / slDistance;
      if (rr < limits.minRR - 0.0001)
        problems.push(`Reward-to-risk is ${rr.toFixed(2)}:1. The minimum is ${limits.minRR}:1.`);
    } else {
      warnings.push("No Take Profit set. You must close the trade by hand.");
    }
    const notional = draft.lots * inst.contract * draft.entry;
    const lev = notional / balance;
    if (lev > limits.maxLeverage)
      warnings.push(`Notional leverage is ${lev.toFixed(1)}:1, above your ${limits.maxLeverage}:1 guide.`);
  }

  return {
    ok: problems.length === 0,
    problems,
    warnings,
    riskMoney,
    riskPct: balance > 0 ? (riskMoney / balance) * 100 : 0,
    rr,
  };
}

export interface Analysis {
  symbol: string;
  bias: "Bullish" | "Bearish" | "Neutral";
  score: number;
  rsi: number;
  summary: string;
  watch: string[];
}

export function analyse(inst: Instrument): Analysis {
  const r = rsi(inst.history);
  const last = inst.history[inst.history.length - 1];
  const avg =
    inst.history.slice(-12).reduce((a, b) => a + b, 0) / Math.min(12, inst.history.length);
  const trendUp = last > avg;
  let bias: Analysis["bias"] = "Neutral";
  let score = 0;
  if (trendUp && r < 70) {
    bias = "Bullish";
    score = 55 + Math.min(25, (70 - r) / 2);
  } else if (!trendUp && r > 30) {
    bias = "Bearish";
    score = 55 + Math.min(25, (r - 30) / 2);
  } else if (r >= 70) {
    bias = "Bearish";
    score = 62;
  } else if (r <= 30) {
    bias = "Bullish";
    score = 62;
  }
  const overbought = r >= 70;
  const oversold = r <= 30;
  const watch: string[] = [];
  if (overbought) watch.push(`RSI ${r} is overbought. A pullback is possible. Do not chase the top.`);
  if (oversold) watch.push(`RSI ${r} is oversold. Do not catch a falling knife without a stop.`);
  if (Math.abs(inst.change) > 2) watch.push(`Price moved ${inst.change.toFixed(2)}% today. Expect wider spreads.`);
  watch.push("Weekend and news gaps can jump over your Stop Loss. Size the trade for that risk.");

  const summary =
    bias === "Neutral"
      ? `${inst.symbol} shows no clear trend on the short window. Stay flat until price leaves the range.`
      : `${inst.symbol} leans ${bias.toLowerCase()}. Short-window trend ${trendUp ? "is up" : "is down"} and RSI is ${r}. ${
          bias === "Bullish"
            ? "A stop below the recent low is the safer structure."
            : "A stop above the recent high is the safer structure."
        }`;

  return {
    symbol: inst.symbol,
    bias,
    score: Math.round(score),
    rsi: r,
    summary,
    watch,
  };
}
