export type Group =
  | "Majors"
  | "Crosses"
  | "Exotics"
  | "Metals"
  | "Energy"
  | "Indices"
  | "Crypto"
  | "Stocks";

export interface InstrumentSeed {
  symbol: string;
  name: string;
  group: Group;
  price: number;
  digits: number;
  spread: number;
  contract: number;
}

export const SEEDS: InstrumentSeed[] = [
  // Majors (7)
  { symbol: "EUR/USD", name: "Euro / US Dollar", group: "Majors", price: 1.08205, digits: 5, spread: 1.1, contract: 100000 },
  { symbol: "GBP/USD", name: "British Pound / US Dollar", group: "Majors", price: 1.29573, digits: 5, spread: 1.4, contract: 100000 },
  { symbol: "USD/JPY", name: "US Dollar / Japanese Yen", group: "Majors", price: 161.201, digits: 3, spread: 1.2, contract: 100000 },
  { symbol: "AUD/USD", name: "Australian Dollar / US Dollar", group: "Majors", price: 0.62104, digits: 5, spread: 1.6, contract: 100000 },
  { symbol: "USD/CAD", name: "US Dollar / Canadian Dollar", group: "Majors", price: 1.43812, digits: 5, spread: 1.5, contract: 100000 },
  { symbol: "USD/CHF", name: "US Dollar / Swiss Franc", group: "Majors", price: 0.89734, digits: 5, spread: 1.7, contract: 100000 },
  { symbol: "NZD/USD", name: "New Zealand Dollar / US Dollar", group: "Majors", price: 0.56412, digits: 5, spread: 2.1, contract: 100000 },

  // Crosses (13)
  { symbol: "EUR/GBP", name: "Euro / British Pound", group: "Crosses", price: 0.83511, digits: 5, spread: 1.4, contract: 100000 },
  { symbol: "EUR/JPY", name: "Euro / Japanese Yen", group: "Crosses", price: 174.412, digits: 3, spread: 1.6, contract: 100000 },
  { symbol: "GBP/JPY", name: "British Pound / Japanese Yen", group: "Crosses", price: 208.842, digits: 3, spread: 2.4, contract: 100000 },
  { symbol: "EUR/AUD", name: "Euro / Australian Dollar", group: "Crosses", price: 1.74205, digits: 5, spread: 2.2, contract: 100000 },
  { symbol: "EUR/CAD", name: "Euro / Canadian Dollar", group: "Crosses", price: 1.55531, digits: 5, spread: 2.3, contract: 100000 },
  { symbol: "EUR/CHF", name: "Euro / Swiss Franc", group: "Crosses", price: 0.97112, digits: 5, spread: 1.8, contract: 100000 },
  { symbol: "GBP/AUD", name: "British Pound / Australian Dollar", group: "Crosses", price: 2.08614, digits: 5, spread: 3.1, contract: 100000 },
  { symbol: "GBP/CAD", name: "British Pound / Canadian Dollar", group: "Crosses", price: 1.86244, digits: 5, spread: 3.0, contract: 100000 },
  { symbol: "AUD/JPY", name: "Australian Dollar / Japanese Yen", group: "Crosses", price: 100.124, digits: 3, spread: 2.0, contract: 100000 },
  { symbol: "CAD/JPY", name: "Canadian Dollar / Japanese Yen", group: "Crosses", price: 112.061, digits: 3, spread: 2.2, contract: 100000 },
  { symbol: "CHF/JPY", name: "Swiss Franc / Japanese Yen", group: "Crosses", price: 179.644, digits: 3, spread: 2.6, contract: 100000 },
  { symbol: "NZD/JPY", name: "New Zealand Dollar / Japanese Yen", group: "Crosses", price: 90.931, digits: 3, spread: 2.4, contract: 100000 },
  { symbol: "AUD/NZD", name: "Australian Dollar / New Zealand Dollar", group: "Crosses", price: 1.10084, digits: 5, spread: 2.6, contract: 100000 },

  // Exotics (10)
  { symbol: "USD/ZAR", name: "US Dollar / South African Rand", group: "Exotics", price: 18.214, digits: 4, spread: 9, contract: 100000 },
  { symbol: "USD/MXN", name: "US Dollar / Mexican Peso", group: "Exotics", price: 20.412, digits: 4, spread: 12, contract: 100000 },
  { symbol: "USD/TRY", name: "US Dollar / Turkish Lira", group: "Exotics", price: 34.882, digits: 4, spread: 22, contract: 100000 },
  { symbol: "USD/SGD", name: "US Dollar / Singapore Dollar", group: "Exotics", price: 1.34122, digits: 5, spread: 2.4, contract: 100000 },
  { symbol: "USD/HKD", name: "US Dollar / Hong Kong Dollar", group: "Exotics", price: 7.78412, digits: 5, spread: 4, contract: 100000 },
  { symbol: "USD/SEK", name: "US Dollar / Swedish Krona", group: "Exotics", price: 10.8824, digits: 4, spread: 16, contract: 100000 },
  { symbol: "USD/NOK", name: "US Dollar / Norwegian Krone", group: "Exotics", price: 11.0421, digits: 4, spread: 18, contract: 100000 },
  { symbol: "USD/PLN", name: "US Dollar / Polish Zloty", group: "Exotics", price: 4.0421, digits: 4, spread: 14, contract: 100000 },
  { symbol: "USD/BRL", name: "US Dollar / Brazilian Real", group: "Exotics", price: 5.8821, digits: 4, spread: 24, contract: 100000 },
  { symbol: "USD/CNH", name: "US Dollar / Chinese Yuan", group: "Exotics", price: 7.2812, digits: 4, spread: 6, contract: 100000 },

  // Metals (4)
  { symbol: "XAU/USD", name: "Gold / US Dollar", group: "Metals", price: 2685.4, digits: 2, spread: 24, contract: 100 },
  { symbol: "XAG/USD", name: "Silver / US Dollar", group: "Metals", price: 31.204, digits: 3, spread: 3, contract: 5000 },
  { symbol: "XPT/USD", name: "Platinum / US Dollar", group: "Metals", price: 968.4, digits: 2, spread: 40, contract: 100 },
  { symbol: "XPD/USD", name: "Palladium / US Dollar", group: "Metals", price: 1024.8, digits: 2, spread: 55, contract: 100 },

  // Energy (3)
  { symbol: "USOIL", name: "WTI Crude Oil", group: "Energy", price: 71.24, digits: 2, spread: 3, contract: 1000 },
  { symbol: "UKOIL", name: "Brent Crude Oil", group: "Energy", price: 75.08, digits: 2, spread: 4, contract: 1000 },
  { symbol: "XNG/USD", name: "Natural Gas", group: "Energy", price: 3.412, digits: 3, spread: 6, contract: 10000 },

  // Indices (6)
  { symbol: "US30", name: "Dow Jones 30 Index", group: "Indices", price: 44210, digits: 1, spread: 2.4, contract: 10 },
  { symbol: "US100", name: "Nasdaq 100 Index", group: "Indices", price: 20920, digits: 1, spread: 1.5, contract: 10 },
  { symbol: "US500", name: "S&P 500 Index", group: "Indices", price: 5900.5, digits: 2, spread: 0.6, contract: 10 },
  { symbol: "GER40", name: "DAX 40 Index", group: "Indices", price: 20100.5, digits: 1, spread: 1.2, contract: 10 },
  { symbol: "UK100", name: "FTSE 100 Index", group: "Indices", price: 8210.4, digits: 1, spread: 1.1, contract: 10 },
  { symbol: "JP225", name: "Nikkei 225 Index", group: "Indices", price: 39420, digits: 1, spread: 9, contract: 10 },

  // Crypto (6)
  { symbol: "BTC/USD", name: "Bitcoin / US Dollar", group: "Crypto", price: 48197, digits: 1, spread: 40, contract: 1 },
  { symbol: "ETH/USD", name: "Ethereum / US Dollar", group: "Crypto", price: 3402.5, digits: 2, spread: 2.4, contract: 1 },
  { symbol: "SOL/USD", name: "Solana / US Dollar", group: "Crypto", price: 182.4, digits: 2, spread: 0.4, contract: 1 },
  { symbol: "XRP/USD", name: "Ripple / US Dollar", group: "Crypto", price: 2.412, digits: 4, spread: 0.002, contract: 1 },
  { symbol: "BNB/USD", name: "BNB / US Dollar", group: "Crypto", price: 612.4, digits: 2, spread: 0.9, contract: 1 },
  { symbol: "LTC/USD", name: "Litecoin / US Dollar", group: "Crypto", price: 102.4, digits: 2, spread: 0.3, contract: 1 },

  // Stocks (8)
  { symbol: "AAPL", name: "Apple Inc.", group: "Stocks", price: 242.12, digits: 2, spread: 14, contract: 100 },
  { symbol: "TSLA", name: "Tesla Inc.", group: "Stocks", price: 402.4, digits: 2, spread: 26, contract: 100 },
  { symbol: "NVDA", name: "NVIDIA Corp.", group: "Stocks", price: 138.42, digits: 2, spread: 12, contract: 100 },
  { symbol: "MSFT", name: "Microsoft Corp.", group: "Stocks", price: 428.1, digits: 2, spread: 20, contract: 100 },
  { symbol: "AMZN", name: "Amazon.com Inc.", group: "Stocks", price: 204.6, digits: 2, spread: 14, contract: 100 },
  { symbol: "META", name: "Meta Platforms Inc.", group: "Stocks", price: 582.3, digits: 2, spread: 24, contract: 100 },
  { symbol: "GOOGL", name: "Alphabet Inc.", group: "Stocks", price: 188.2, digits: 2, spread: 12, contract: 100 },
  { symbol: "NFLX", name: "Netflix Inc.", group: "Stocks", price: 864.5, digits: 2, spread: 30, contract: 100 },
];

export interface Instrument extends InstrumentSeed {
  change: number;
  history: number[];
}

export function seedMarket(): Instrument[] {
  return SEEDS.map((s) => {
    const hist: number[] = [];
    let p = s.price;
    for (let i = 0; i < 40; i++) {
      p = p * (1 + (Math.random() - 0.5) * 0.0012);
      hist.push(p);
    }
    hist[hist.length - 1] = s.price;
    return { ...s, change: 0, history: hist };
  });
}

function volatility(group: Group): number {
  if (group === "Crypto") return 0.0022;
  if (group === "Indices") return 0.0009;
  if (group === "Stocks") return 0.0014;
  if (group === "Energy") return 0.0012;
  if (group === "Metals") return 0.0007;
  if (group === "Exotics") return 0.0006;
  return 0.0004;
}

export function tickMarket(list: Instrument[]): Instrument[] {
  return list.map((inst) => {
    const vol = volatility(inst.group);
    const last = inst.history[inst.history.length - 1];
    const next = +(last * (1 + (Math.random() - 0.5) * vol * 2)).toFixed(inst.digits);
    const history = [...inst.history.slice(-59), next];
    const first = history[0];
    return { ...inst, price: next, history, change: ((next - first) / first) * 100 };
  });
}

export function rsi(history: number[]): number {
  const period = Math.min(14, history.length - 1);
  if (period < 2) return 50;
  let gain = 0;
  let loss = 0;
  const slice = history.slice(-(period + 1));
  for (let i = 1; i < slice.length; i++) {
    const diff = slice[i] - slice[i - 1];
    if (diff >= 0) gain += diff;
    else loss -= diff;
  }
  if (loss === 0) return 100;
  const rs = gain / period / (loss / period);
  return Math.round((100 - 100 / (1 + rs)) * 10) / 10;
}

export function pipSize(inst: Instrument): number {
  if (inst.symbol.includes("JPY")) return 0.01;
  if (inst.group === "Majors" || inst.group === "Crosses" || inst.group === "Exotics") return 0.0001;
  if (inst.group === "Metals") return inst.symbol === "XAU/USD" ? 0.1 : 0.01;
  if (inst.group === "Stocks") return 0.01;
  if (inst.group === "Indices") return 1;
  if (inst.group === "Crypto") return 1;
  return 0.01;
}

export function money(n: number, currency = "USD"): string {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  });
}

export function utcNow(): Date {
  return new Date();
}

export function sessions(now: Date) {
  const h = now.getUTCHours() + now.getUTCMinutes() / 60;
  const inRange = (start: number, end: number) =>
    start < end ? h >= start && h < end : h >= start || h < end;
  return [
    { name: "Sydney", open: inRange(21, 6), hours: "21:00–06:00 UTC" },
    { name: "Tokyo", open: inRange(0, 9), hours: "00:00–09:00 UTC" },
    { name: "London", open: inRange(7, 16), hours: "07:00–16:00 UTC" },
    { name: "New York", open: inRange(12, 21), hours: "12:00–21:00 UTC" },
  ];
}
