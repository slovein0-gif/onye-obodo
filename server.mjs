import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const PORT = Number(process.env.PORT || 8787);
const SERVE_DIR = process.env.SERVE_DIR || "";

const ENV_GOOGLE_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
const GOOGLE_BASE = "https://generativelanguage.googleapis.com/v1beta";
const GOOGLE_MODELS = [
  process.env.GOOGLE_AI_MODEL,
  "gemini-3.8-flash",
  "gemini-flash-latest",
  "gemini-3.5-flash",
  "gemini-2.5-flash",
].filter(Boolean);

// A key typed in the app is kept here, in memory only. A restart clears it.
let APP_GOOGLE_KEY = "";
let APP_GOOGLE_MODEL = "";

const FREEBUFF_KEY = process.env.FREEBUFF_API_KEY || "";
const FREEBUFF_BASE = "https://api.freebuff.page/v1";
const FREEBUFF_MODEL = process.env.FREEBUFF_MODEL || "deepseek/deepseek-v4-flash-fast";

// Google AI is used first when its key is present, then Freebuff.
function googleKey() {
  return APP_GOOGLE_KEY || ENV_GOOGLE_KEY;
}

function googleModels() {
  return [APP_GOOGLE_MODEL, ...GOOGLE_MODELS].filter(Boolean);
}

function provider() {
  if (googleKey()) return "google";
  if (FREEBUFF_KEY) return "freebuff";
  return "none";
}

function model() {
  if (provider() === "google") return googleModels()[0] || "";
  if (provider() === "freebuff") return FREEBUFF_MODEL;
  return "";
}

function statusBody() {
  return {
    configured: provider() !== "none",
    provider: provider(),
    model: model(),
    fromApp: Boolean(APP_GOOGLE_KEY),
  };
}

const SYSTEM_PROMPT = [
  "You are NEXA, the assistant inside ONYE OBODO, a forex trading practice app.",
  "Answer in short, plain English. Use simple words and short paragraphs.",
  "You can explain markets, risk, stop losses and how to use the app.",
  "You never promise profits and you never state financial advice as fact.",
  "Remind the user that prices in this app are simulated and that trading carries risk.",
  "Keep answers under 200 words unless the user asks for more.",
].join(" ");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

function sendJson(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(text);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 200_000) throw new Error("Request body is too large.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function cleanMessages(input) {
  if (!Array.isArray(input)) return [];
  const out = [];
  for (const m of input.slice(-24)) {
    if (!m || typeof m !== "object") continue;
    const role = m.role === "assistant" ? "assistant" : m.role === "user" ? "user" : null;
    const content = typeof m.content === "string" ? m.content.trim().slice(0, 6000) : "";
    if (!role || !content) continue;
    const prev = out[out.length - 1];
    if (prev && prev.role === role) prev.content += "\\n\\n" + content;
    else out.push({ role, content });
  }
  return out;
}

function fail(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function callGoogle(messages, model) {
  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const res = await fetch(`${GOOGLE_BASE}/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": googleKey(),
    },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents,
      generationConfig: { temperature: 0.7, maxOutputTokens: 900 },
    }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      (data && data.error && data.error.message) || `Google AI answered with status ${res.status}.`;
    if ([400, 403, 404].includes(res.status) && /not found|not supported|invalid model/i.test(message)) {
      throw fail(`The model ${model} is not available for this key.`, 404);
    }
    if (res.status === 400 && /api key/i.test(message)) throw fail("The Google AI key is not valid. " + message, 401);
    if (res.status === 429) throw fail("The Google AI free limit is reached for now. Wait a minute and try again.", 429);
    throw fail(message, res.status);
  }

  const candidate = data && data.candidates && data.candidates[0];
  const parts = candidate && candidate.content && candidate.content.parts;
  const reply = Array.isArray(parts) ? parts.map((p) => (p && p.text) || "").join("").trim() : "";
  if (!reply) {
    if (candidate && candidate.finishReason === "SAFETY") {
      throw fail("The model blocked this answer. Ask the question in other words.", 400);
    }
    throw new Error("The model returned an empty answer.");
  }
  return reply;
}

async function callGoogleWithFallback(messages) {
  let last;
  for (const name of googleModels()) {
    try {
      const reply = await callGoogle(messages, name);
      return { reply, model: name };
    } catch (e) {
      last = e;
      if (e.status !== 404) throw e;
    }
  }
  throw last || new Error("No Google AI model answered.");
}

async function callFreebuff(messages) {
  const res = await fetch(`${FREEBUFF_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${FREEBUFF_KEY}`,
    },
    body: JSON.stringify({
      model: FREEBUFF_MODEL,
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
      temperature: 0.7,
      max_tokens: 900,
    }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      (data && data.error && data.error.message) || `The Freebuff API answered with status ${res.status}.`;
    throw fail(message, res.status);
  }
  const reply = data && data.choices && data.choices[0] && data.choices[0].message
    ? String(data.choices[0].message.content || "").trim()
    : "";
  if (!reply) throw new Error("The model returned an empty answer.");
  return { reply, model: FREEBUFF_MODEL };
}

// Built-in engine. It needs no key and it always answers.
// It gives short, plain-English guidance about risk and the app.
const BUILTIN_RULES = [
  {
    match: /stop ?loss|sl\\b/i,
    reply:
      "A Stop Loss is a price where your trade closes by itself to cap the loss.\\n\\nSet it before you enter. For a BUY, put it below the entry. For a SELL, put it above the entry. Size the trade so the distance to the stop costs no more than 1% of your account.\\n\\nIn this app, an order without a Stop Loss is blocked.",
  },
  {
    match: /how much|position siz|lot size|risk(ing)? per trade/i,
    reply:
      "A safe starting rule is 1% risk per trade.\\n\\n1. Pick the stop distance in pips.\\n2. Find the pip value for your lot size.\\n3. Divide the money you accept to lose by that pip cost.\\n\\nThe Trade Terminal does this for you: set the stop, then tap Use auto. The app caps the lot size and blocks a trade above your risk limit.",
  },
  {
    match: /rsi/i,
    reply:
      "RSI is a 0 to 100 reading of recent price strength.\\n\\nAbove 70 often means the market is stretched up. Below 30 often means it is stretched down. RSI does not predict the next move. Use it with the trend, the session time and a Stop Loss.",
  },
  {
    match: /leverage|margin/i,
    reply:
      "Leverage lets you open a bigger trade than your balance. It multiplies profit and loss in the same way.\\n\\nKeep leverage low and keep the money at risk per trade small. The Risk and Control page has a leverage guide and a lot cap.",
  },
  {
    match: /drawdown|daily (loss|cap)|limit/i,
    reply:
      "Your limits are in Risk and Control: risk per trade, daily loss cap, weekly cap, max drawdown, max open positions, lot cap and minimum reward-to-risk.\\n\\nThe app checks each order against them. When the daily loss cap is hit, new orders stop until the next day.",
  },
  {
    match: /pending|limit order|stop order/i,
    reply:
      "A pending order waits for price to reach a level you set. A limit order waits for a better price. A stop order waits for a breakout price.\\n\\nBoth still need a Stop Loss. You can cancel a pending order in the Trade Terminal.",
  },
  {
    match: /strateg|backtest/i,
    reply:
      "Open Strategy Lab. Pick a market and one entry rule. Set risk and reward-to-risk, then run the backtest. You get trades, win rate, profit factor and drawdown on simulated data.\\n\\nA good simulated result is not a promise. Test small and keep your stop.",
  },
  {
    match: /music|track|beat/i,
    reply:
      "Open AI Music Studio. Pick one of the 19 presets, set the volume and press Play. Tap Save to library to keep the preset with its settings.\\n\\nThe sound is made in your browser. No file is downloaded and no account is needed.",
  },
  {
    match: /video|storyboard/i,
    reply:
      "Use Video Storyboard to plan the shots and export the script. Use AI Video to make a short vertical video from text lines. It records on your device as a webm file.\\n\\nKeep it under 10 seconds on a phone so memory stays low.",
  },
  {
    match: /website|builder|host|deploy/i,
    reply:
      "App and Website Builder makes a one-file page. Fill the fields, watch the preview, then download the HTML.\\n\\nDeploy and Host gives you the free host steps. This app cannot publish to the internet by itself.",
  },
  {
    match: /who are you|what can you do|help/i,
    reply:
      "I am NEXA, the assistant inside ONYE OBODO. I can explain risk, Stop Loss, position size, RSI, the trading pages and the media studios.\\n\\nI do not predict prices and I do not give financial advice. All trading here is a demo with virtual money.",
  },
];

function builtinReply(messages, context = "") {
  const last = [...messages].reverse().find((m) => m.role === "user");
  const q = last ? last.content : "";
  if (context && /my (account|risk|position|balance|trade|equity)|how am i|portfolio|exposure/i.test(q)) {
    return [
      "Here is the state of your practice account right now:",
      "",
      context,
      "",
      "Keep every new trade inside these limits. If the daily cap is reached, wait until the next day. This is a demo account, and this is not financial advice.",
    ].join("\\n");
  }
  for (const rule of BUILTIN_RULES) {
    if (rule.match.test(q)) return rule.reply;
  }
  return [
    "I can answer questions about risk, Stop Loss, position size, RSI, the trade pages and the studios.",
    "",
    "Try one of these:",
    "- How much should I risk on one trade?",
    "- What is a Stop Loss?",
    "- How does the daily loss cap work?",
    "",
    "This answer comes from the built-in engine. Prices in this app are simulated, and this is not financial advice.",
  ].join("\\n");
}

async function listGoogleModels(key) {
  const res = await fetch(`${GOOGLE_BASE}/models?pageSize=200`, {
    headers: { "x-goog-api-key": key },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      (data && data.error && data.error.message) || `Google AI answered with status ${res.status}.`;
    if (res.status === 400 || res.status === 403) {
      throw fail("The Google AI key is not valid. " + message, 400);
    }
    throw fail(message, res.status);
  }
  const list = Array.isArray(data && data.models) ? data.models : [];
  return list.map((m) => String((m && m.name) || "").replace(/^models\\//, ""));
}

async function serveStatic(req, res, pathname) {
  if (!SERVE_DIR) {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
    return;
  }
  const safe = normalize(pathname).replace(/^(\\.\\.[/\\\\])+/, "");
  let file = join(SERVE_DIR, safe === "/" ? "index.html" : safe);
  let body;
  try {
    body = await readFile(file);
  } catch {
    file = join(SERVE_DIR, "index.html");
    try {
      body = await readFile(file);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
      return;
    }
  }
  const type = MIME[extname(file)] || "application/octet-stream";
  res.writeHead(200, {
    "Content-Type": type,
    "Cache-Control": file.endsWith("index.html") ? "no-store" : "public, max-age=3600",
  });
  res.end(body);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = decodeURIComponent(url.pathname);

  if (pathname === "/api/nexa/status") {
    sendJson(res, 200, statusBody());
    return;
  }

  if (pathname === "/api/nexa/key" && req.method === "POST") {
    try {
      const raw = await readBody(req);
      const parsed = JSON.parse(raw || "{}");
      const key = typeof parsed.key === "string" ? parsed.key.trim() : "";
      if (key.length < 20 || /\\s/.test(key)) {
        sendJson(res, 400, { error: "That is not a full key. Paste the whole key with no spaces." });
        return;
      }
      const names = await listGoogleModels(key);
      const usable = googleModels().filter((m) => names.includes(m));
      if (usable.length === 0) {
        sendJson(res, 400, {
          error: "The key works, but it cannot use the Gemini chat models. Make a new key in Google AI Studio.",
        });
        return;
      }
      APP_GOOGLE_KEY = key;
      APP_GOOGLE_MODEL = usable[0];
      sendJson(res, 200, statusBody());
    } catch (e) {
      const status = typeof e.status === "number" ? e.status : 502;
      sendJson(res, status >= 400 && status < 600 ? status : 502, {
        error: e.message || "The key could not be checked.",
      });
    }
    return;
  }

  if (pathname === "/api/nexa/key" && req.method === "DELETE") {
    APP_GOOGLE_KEY = "";
    APP_GOOGLE_MODEL = "";
    sendJson(res, 200, statusBody());
    return;
  }

  if (pathname === "/api/nexa" && req.method === "POST") {
    try {
      const raw = await readBody(req);
      const parsed = JSON.parse(raw || "{}");
      const messages = cleanMessages(parsed.messages);
      if (messages.length === 0) {
        sendJson(res, 400, { error: "Send at least one message." });
        return;
      }
      const context = typeof parsed.context === "string" ? parsed.context.slice(0, 1200) : "";
      if (provider() === "none") {
        sendJson(res, 200, { reply: builtinReply(messages, context), model: "built-in rule engine", provider: "built-in" });
        return;
      }
      try {
        const enriched = context
          ? [...messages, { role: "user", content: `Account state for context only, do not repeat it word for word: ${context}` }]
          : messages;
        const out = provider() === "google" ? await callGoogleWithFallback(enriched) : await callFreebuff(enriched);
        sendJson(res, 200, { reply: out.reply, model: out.model, provider: provider() });
      } catch (e) {
        const reason = e && e.message ? e.message : "The AI engine did not answer.";
        sendJson(res, 200, {
          reply: `${builtinReply(messages, context)}\\n\\n(The AI engine did not answer: ${reason} So the built-in engine answered.)`,
          model: "built-in rule engine",
          provider: "built-in",
        });
      }
    } catch (e) {
      const status = typeof e.status === "number" ? e.status : 502;
      sendJson(res, status >= 400 && status < 600 ? status : 502, { error: e.message || "The request failed." });
    }
    return;
  }

  if (pathname.startsWith("/api/")) {
    sendJson(res, 404, { error: "Unknown API path." });
    return;
  }

  if (req.method === "GET" || req.method === "HEAD") {
    await serveStatic(req, res, pathname);
    return;
  }

  res.writeHead(405, { "Content-Type": "text/plain" });
  res.end("Method not allowed");
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(
    `NEXA server on http://0.0.0.0:${PORT} · provider ${provider()} · model ${model() || "-"}`,
  );
});
