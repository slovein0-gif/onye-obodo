import { useMemo, useState } from "react";
import { money, pipSize, rsi, type Instrument } from "./market";
import { autoLots, pipValue, toPips } from "./engine";
import { timeLabel, uid, type ClosedTrade, type RoundUp, type Strategy } from "./store";
import { Badge, Stat } from "./ui";

/* ------------------------------ Strategy Lab ----------------------------- */

interface Run {
  trades: number;
  wins: number;
  profitFactor: number;
  maxDd: number;
  curve: number[];
}

function seeded(symbol: string): () => number {
  let h = 2166136261;
  for (const c of symbol) h = (h ^ c.charCodeAt(0)) * 16777619;
  return () => {
    h = (h * 1664525 + 1013904223) % 4294967296;
    return h / 4294967296;
  };
}

function backtest(inst: Instrument, rule: Strategy["rule"], riskPct: number, rr: number): Run {
  const rand = seeded(inst.symbol + rule);
  const series: number[] = [];
  let price = inst.price;
  for (let i = 0; i < 320; i++) {
    price = price * (1 + (rand() - 0.5) * 0.0022);
    series.push(price);
  }
  const risk = riskPct / 100;
  let balance = 10000;
  let peak = balance;
  let maxDd = 0;
  let wins = 0;
  let trades = 0;
  let grossWin = 0;
  let grossLoss = 0;
  const curve: number[] = [balance];

  for (let i = 20; i < series.length - 6; i += 5) {
    const window = series.slice(Math.max(0, i - 15), i + 1);
    const r = rsi(window);
    const up = series[i] > series[i - 5];
    const enter =
      rule === "oversold" ? r < 35 : rule === "overbought" ? r > 65 : up;
    if (!enter) continue;
    const side = rule === "overbought" ? -1 : rule === "oversold" ? 1 : 1;
    const stop = series[i] * (1 - 0.002 * side);
    const target = series[i] * (1 + 0.002 * rr * side);
    let exit = series[i];
    for (let j = i + 1; j < Math.min(i + 6, series.length); j++) {
      const hitStop = side === 1 ? series[j] <= stop : series[j] >= stop;
      const hitTarget = side === 1 ? series[j] >= target : series[j] <= target;
      if (hitStop) {
        exit = stop;
        break;
      }
      if (hitTarget) {
        exit = target;
        break;
      }
      exit = series[j];
    }
    const pct = ((exit - series[i]) / series[i]) * side;
    const pnl = balance * risk * (pct / 0.002);
    balance += pnl;
    trades += 1;
    if (pnl >= 0) {
      wins += 1;
      grossWin += pnl;
    } else {
      grossLoss += Math.abs(pnl);
    }
    peak = Math.max(peak, balance);
    maxDd = Math.max(maxDd, ((peak - balance) / peak) * 100);
    curve.push(Math.round(balance));
  }

  return {
    trades,
    wins,
    profitFactor: grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 99 : 0,
    maxDd,
    curve,
  };
}

function Curve({ data }: { data: number[] }) {
  const w = 460;
  const h = 110;
  if (data.length < 2) return <p className="empty">Not enough trades to draw a curve.</p>;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data
    .map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / span) * h}`)
    .join(" ");
  return (
    <svg className="curve" viewBox={`0 0 ${w} ${h}`} aria-label="Equity curve">
      <polyline points={pts} fill="none" stroke="#36d399" strokeWidth="2" />
    </svg>
  );
}

export function StrategyLab(props: {
  market: Instrument[];
  strategies: Strategy[];
  onSave: (s: Strategy) => void;
  onDelete: (id: string) => void;
}) {
  const { market, strategies, onSave, onDelete } = props;
  const [symbol, setSymbol] = useState(market[0]?.symbol ?? "EUR/USD");
  const [rule, setRule] = useState<Strategy["rule"]>("oversold");
  const [riskPct, setRiskPct] = useState("1");
  const [rr, setRr] = useState("1.5");
  const [name, setName] = useState("My strategy");
  const inst = market.find((i) => i.symbol === symbol) ?? market[0];
  const [run, setRun] = useState<Run | null>(null);

  const labels: Record<Strategy["rule"], string> = {
    oversold: "Buy when RSI is under 35",
    overbought: "Sell when RSI is over 65",
    trend: "Buy when the short trend is up",
  };

  return (
    <div className="stack">
      <section className="card">
        <div className="card-head">
          <h2>Strategy Lab</h2>
          <Badge tone="muted">Simulated data</Badge>
        </div>
        <p className="muted">
          Build one simple rule, test it on a simulated price history, and save the result. The test uses virtual money and
          does not predict the market.
        </p>
        <div className="form-grid">
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            <span>Market</span>
            <select value={symbol} onChange={(e) => { setSymbol(e.target.value); setRun(null); }}>
              {market.map((i) => <option key={i.symbol} value={i.symbol}>{i.symbol}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Entry rule</span>
            <select value={rule} onChange={(e) => { setRule(e.target.value as Strategy["rule"]); setRun(null); }}>
              {(Object.keys(labels) as Strategy["rule"][]).map((r) => <option key={r} value={r}>{labels[r]}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Risk per trade (%)</span>
            <input value={riskPct} inputMode="decimal" onChange={(e) => setRiskPct(e.target.value)} />
          </label>
          <label className="field">
            <span>Reward-to-risk</span>
            <input value={rr} inputMode="decimal" onChange={(e) => setRr(e.target.value)} />
          </label>
        </div>
        <div className="row">
          <button
            className="btn primary"
            onClick={() => setRun(backtest(inst, rule, Math.max(0.1, Number(riskPct) || 1), Math.max(0.5, Number(rr) || 1.5)))}
          >
            Run backtest
          </button>
          <button
            className="btn ghost"
            disabled={!run}
            onClick={() => {
              if (!run) return;
              onSave({
                id: uid(),
                name: name.trim() || "Untitled strategy",
                symbol,
                rule,
                riskPct: Number(riskPct) || 1,
                rr: Number(rr) || 1.5,
                trades: run.trades,
                winRate: run.trades ? Math.round((run.wins / run.trades) * 100) : 0,
                profitFactor: Math.round(run.profitFactor * 100) / 100,
                maxDd: Math.round(run.maxDd * 10) / 10,
                at: Date.now(),
              });
            }}
          >
            Save strategy
          </button>
        </div>
        {run ? (
          <div className="run-out">
            <div className="grid-4">
              <Stat label="Trades" value={String(run.trades)} />
              <Stat label="Win rate" value={`${run.trades ? Math.round((run.wins / run.trades) * 100) : 0}%`} />
              <Stat label="Profit factor" value={run.profitFactor.toFixed(2)} tone={run.profitFactor >= 1 ? "pos" : "neg"} />
              <Stat label="Max drawdown" value={`${run.maxDd.toFixed(1)}%`} tone={run.maxDd > 20 ? "warn" : undefined} />
            </div>
            <Curve data={run.curve} />
            <p className="muted small">Equity curve on the simulated history. Past simulated results do not promise future results.</p>
          </div>
        ) : (
          <p className="empty">Run a backtest to see trades, win rate, profit factor and drawdown.</p>
        )}
      </section>

      <section className="card">
        <div className="card-head"><h2>Saved strategies</h2><Badge tone="muted">{strategies.length}</Badge></div>
        {strategies.length === 0 ? (
          <p className="empty">No strategy saved yet.</p>
        ) : (
          <div className="mini-table">
            {strategies.map((s) => (
              <div key={s.id} className="mini-row">
                <div>
                  <strong>{s.name}</strong>
                  <small>{s.symbol} · {labels[s.rule]} · {s.trades} trades · {s.winRate}% wins · PF {s.profitFactor} · DD {s.maxDd}%</small>
                  <small>{timeLabel(s.at)}</small>
                </div>
                <button className="link danger-text" onClick={() => onDelete(s.id)}>Delete</button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* --------------------------- Custody & Round-Up -------------------------- */

export function Custody(props: {
  roundUps: RoundUp[];
  closed: ClosedTrade[];
  onReset: () => void;
}) {
  const { roundUps, closed, onReset } = props;
  const [target, setTarget] = useState("50");
  const jar = roundUps.reduce((a, r) => a + r.amount, 0);
  const targetNum = Math.max(1, Number(target) || 50);
  const pct = Math.min(100, (jar / targetNum) * 100);

  return (
    <div className="stack">
      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h2>Round-up jar</h2><Badge tone="muted">Virtual</Badge></div>
          <p className="muted">
            When a trade closes, the odd cents and dollars round up to the next whole dollar. The round-up goes into this jar.
            It is a habit tool only. The app never holds or moves real money.
          </p>
          <div className="jar">
            <strong>{money(jar)}</strong>
            <span>saved in the jar</span>
            <div className="bar"><span style={{ width: `${pct}%` }} /></div>
            <small>{pct.toFixed(0)}% of {money(targetNum)} target</small>
          </div>
          <div className="row">
            <label className="field grow">
              <span>Target (USD)</span>
              <input value={target} inputMode="decimal" onChange={(e) => setTarget(e.target.value)} />
            </label>
            <button className="btn ghost" onClick={onReset} disabled={roundUps.length === 0}>Empty jar</button>
          </div>
        </section>

        <section className="card">
          <div className="card-head"><h2>Custody facts</h2></div>
          <ul className="plain-list">
            <li><div><strong>Your money</strong><small>Stays in your own broker. This app never holds it.</small></div><Badge tone="pos">Safe</Badge></li>
            <li><div><strong>Deposits</strong><small>The app has no deposit or withdrawal feature.</small></div><Badge tone="pos">Off</Badge></li>
            <li><div><strong>Broker link</strong><small>No broker is connected in this build.</small></div><Badge tone="muted">None</Badge></li>
            <li><div><strong>Balance</strong><small>Virtual practice money only.</small></div><Badge tone="warn">Demo</Badge></li>
          </ul>
          <p className="notice">If a person or a site asks you to send money for a trade inside this app, it is not us. Stop and check.</p>
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h2>Round-up history</h2><Badge tone="muted">{roundUps.length}</Badge></div>
        {roundUps.length === 0 ? (
          <p className="empty">No round-up yet. Close a demo trade and the odd cents land here.</p>
        ) : (
          <ul className="log-list">
            {roundUps.slice(0, 40).map((r) => (
              <li key={r.id}>
                <span className="dot dot-trade" />
                <div>
                  <p>{r.from} round-up added {money(r.amount)}</p>
                  <small>{timeLabel(r.at)}</small>
                </div>
              </li>
            ))}
          </ul>
        )}
        <small className="muted">{closed.length} closed trade{closed.length === 1 ? "" : "s"} recorded.</small>
      </section>
    </div>
  );
}

/* ------------------------------ Power Tools ----------------------------- */

export function Tools(props: { market: Instrument[]; equity: number; riskPct: number }) {
  const { market, equity, riskPct } = props;
  const [symbol, setSymbol] = useState(market[0]?.symbol ?? "EUR/USD");
  const [lots, setLots] = useState("0.10");
  const [stopPips, setStopPips] = useState("20");
  const [amount, setAmount] = useState("1000");
  const [from, setFrom] = useState("USD");
  const [to, setTo] = useState("EUR");
  const [years, setYears] = useState("5");
  const [rate, setRate] = useState("8");
  const inst = market.find((i) => i.symbol === symbol) ?? market[0];

  const pip = useMemo(() => pipValue(inst, Number(lots) || 0), [inst, lots]);
  const stop = Math.max(0, Number(stopPips) || 0);
  const riskMoney = pip * stop;
  const riskPctNow = equity > 0 ? (riskMoney / equity) * 100 : 0;
  const suggested = autoLots(equity, riskPct, stop || 20, inst);
  const margin = (Number(lots) || 0) * inst.contract * inst.price;

  const currencies = ["USD", "EUR", "GBP", "JPY", "CAD", "AUD", "CHF", "NGN"];
  const usdRate: Record<string, number> = { USD: 1, EUR: 1.08, GBP: 1.27, JPY: 0.0062, CAD: 0.7, AUD: 0.62, CHF: 1.12, NGN: 0.00065 };
  const converted = (Number(amount) || 0) * (usdRate[from] ?? 1) / (usdRate[to] ?? 1);

  const growth = (Number(amount) || 0) * Math.pow(1 + (Number(rate) || 0) / 100, Number(years) || 0);

  return (
    <div className="stack">
      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h2>Position size and pip value</h2></div>
          <div className="form-grid">
            <label className="field">
              <span>Market</span>
              <select value={symbol} onChange={(e) => setSymbol(e.target.value)}>
                {market.map((i) => <option key={i.symbol} value={i.symbol}>{i.symbol}</option>)}
              </select>
            </label>
            <label className="field"><span>Lots</span><input value={lots} inputMode="decimal" onChange={(e) => setLots(e.target.value)} /></label>
            <label className="field"><span>Stop (pips)</span><input value={stopPips} inputMode="numeric" onChange={(e) => setStopPips(e.target.value)} /></label>
          </div>
          <div className="grid-4">
            <Stat label="Pip value" value={money(pip)} />
            <Stat label="Risk in money" value={money(riskMoney)} tone={riskPctNow > riskPct ? "neg" : undefined} />
            <Stat label="Risk % of equity" value={`${riskPctNow.toFixed(2)}%`} />
            <Stat label="Auto lots at your limit" value={suggested.toFixed(2)} hint={`${riskPct}% risk`} />
          </div>
          <p className="muted small">Pip value = pip size × contract size × lots. Stop distance in pips × pip value = money at risk.</p>
          <hr />
          <h3>Margin</h3>
          <p className="small">{money(margin)} with 1:1 margin at {inst.symbol} {inst.price.toFixed(inst.digits)}. The demo desk is not a real margin account.</p>
        </section>

        <section className="card">
          <div className="card-head"><h2>Currency converter</h2></div>
          <div className="row">
            <label className="field grow"><span>Amount</span><input value={amount} inputMode="decimal" onChange={(e) => setAmount(e.target.value)} /></label>
            <label className="field grow"><span>From</span>
              <select value={from} onChange={(e) => setFrom(e.target.value)}>{currencies.map((c) => <option key={c}>{c}</option>)}</select>
            </label>
            <label className="field grow"><span>To</span>
              <select value={to} onChange={(e) => setTo(e.target.value)}>{currencies.map((c) => <option key={c}>{c}</option>)}</select>
            </label>
          </div>
          <div className="big-out">{converted.toLocaleString("en-US", { maximumFractionDigits: 2 })} {to}</div>
          <p className="muted small">Fixed reference rates for practice. They are not live quotes.</p>
          <hr />
          <h3>Compounding</h3>
          <div className="row">
            <label className="field grow"><span>Years</span><input value={years} inputMode="numeric" onChange={(e) => setYears(e.target.value)} /></label>
            <label className="field grow"><span>Yearly return (%)</span><input value={rate} inputMode="decimal" onChange={(e) => setRate(e.target.value)} /></label>
          </div>
          <div className="big-out">{money(growth)}</div>
          <p className="muted small">Money after compounding. A high return is a big risk, not a promise.</p>
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h2>Distance in pips</h2></div>
        <p className="muted small">Use the trade terminal for real entries. This helper shows how far a stop or target sits from the price.</p>
        <div className="mini-table">
          {market.slice(0, 6).map((i) => (
            <div key={i.symbol} className="mini-row">
              <div>
                <strong>{i.symbol}</strong>
                <small>1 pip = {pipSize(i)} · 50 pips = {(pipSize(i) * 50).toFixed(i.digits)} · 100 pips = {(pipSize(i) * 100).toFixed(i.digits)}</small>
              </div>
              <span className="muted small">{toPips(i, pipSize(i))} pip</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
