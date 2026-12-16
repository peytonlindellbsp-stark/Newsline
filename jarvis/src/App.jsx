import { useState, useEffect, useCallback, useRef } from "react";

// ── CONFIG ────────────────────────────────────────────────────────────────────
const DEFAULT_WATCHLIST = [
  { symbol: "QQQ",   name: "Nasdaq 100 ETF",         sector: "Index" },
  { symbol: "SPY",   name: "S&P 500 ETF",            sector: "Index" },
  { symbol: "IWM",   name: "Russell 2000 ETF",       sector: "Index" },
  { symbol: "TQQQ",  name: "3x Nasdaq 100 ETF",      sector: "Leveraged ETF" },
  { symbol: "SOXL",  name: "3x Semiconductors ETF",  sector: "Leveraged ETF" },
  { symbol: "NVDA",  name: "NVIDIA",                 sector: "Semiconductors" },
  { symbol: "AMD",   name: "Advanced Micro Devices", sector: "Semiconductors" },
  { symbol: "SMCI",  name: "Super Micro Computer",   sector: "Hardware" },
  { symbol: "AAPL",  name: "Apple",                  sector: "Technology" },
  { symbol: "MSFT",  name: "Microsoft",              sector: "Technology" },
  { symbol: "GOOGL", name: "Alphabet",               sector: "Technology" },
  { symbol: "META",  name: "Meta Platforms",         sector: "Technology" },
  { symbol: "AMZN",  name: "Amazon",                 sector: "Consumer" },
  { symbol: "TSLA",  name: "Tesla",                  sector: "Auto / EV" },
  { symbol: "PLTR",  name: "Palantir",               sector: "Software / AI" },
  { symbol: "CRWD",  name: "CrowdStrike",            sector: "Cybersecurity" },
  { symbol: "COIN",  name: "Coinbase",               sector: "Crypto" },
  { symbol: "MSTR",  name: "MicroStrategy",          sector: "Crypto" },
];

const STAGES = [
  { id: "prices",   label: "Prices" },
  { id: "news",     label: "News" },
  { id: "signals",  label: "Signals" },
  { id: "research", label: "Research" },
  { id: "risk",     label: "Risk review" },
];

const NAV = [
  { id: "brief",     label: "Brief" },
  { id: "news",      label: "News" },
  { id: "signals",   label: "Signals" },
  { id: "research",  label: "Research" },
  { id: "chat",      label: "Ask" },
  { id: "watchlist", label: "Watchlist" },
];

const TODAY = new Date().toLocaleDateString("en-US", {
  weekday: "long", year: "numeric", month: "long", day: "numeric",
});

const C = {
  navy: "#0f2747", navy2: "#173560", navyText: "#a9bad4",
  bg: "#eef2f8", card: "#ffffff", border: "#e2e8f0",
  text: "#0f172a", sub: "#475569", mute: "#64748b",
  brand: "#1d4ed8", brandSoft: "#eff6ff",
  amber: "#f59e0b", amberDark: "#d97706",
  up: "#059669", down: "#dc2626", warn: "#b45309", neutral: "#94a3b8",
};
const FONT = "Inter, -apple-system, 'Segoe UI', Roboto, sans-serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

// ── HELPERS ───────────────────────────────────────────────────────────────────
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  },
};

function safeJSON(text) {
  if (!text) return null;
  const t = text.replace(/```json/gi, "").replace(/```/g, "").trim();
  try { return JSON.parse(t); } catch {}
  try {
    let depth = 0, start = -1;
    for (let i = 0; i < t.length; i++) {
      if (t[i] === "{") { if (start < 0) start = i; depth++; }
      else if (t[i] === "}") {
        if (--depth === 0 && start >= 0) {
          try { return JSON.parse(t.slice(start, i + 1)); } catch { start = -1; }
        }
      }
    }
  } catch {}
  try { const m = t.match(/\{[\s\S]+\}/); if (m) return JSON.parse(m[0]); } catch {}
  return null;
}

async function callApi(body) {
  const r = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Request failed (${r.status})`);
  const d = await r.json();
  if (d.error) throw new Error(d.error.message || JSON.stringify(d.error));
  return (d.content || []).filter(b => b.type === "text").map(b => b.text).join("\n");
}

async function fetchPrices(symbols) {
  try {
    const r = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "prices", symbols }),
    });
    const d = await r.json();
    return d.prices || {};
  } catch { return {}; }
}

const ask = (system, user) =>
  callApi({ max_tokens: 2000, system, messages: [{ role: "user", content: user }] });
const askChat = (system, messages) =>
  callApi({ max_tokens: 1000, system, messages });

const priceContext = prices =>
  Object.entries(prices).map(([s, p]) => `${s}:$${p.close.toFixed(2)}`).join(", ");

const signalColor = s => {
  const u = (s || "").toUpperCase();
  if (u.includes("BUY")) return C.up;
  if (u.includes("SELL")) return C.down;
  return C.neutral;
};
const biasColor = b => ({ BULL: C.up, BEAR: C.down }[(b || "").toUpperCase()] || C.neutral);
const impactColor = i => ({ HIGH: C.down, MEDIUM: C.warn }[(i || "").toUpperCase()] || C.neutral);
const dirColor = d => {
  const u = (d || "").toUpperCase();
  return u === "CALL" || u === "LONG" ? C.up : u === "PUT" || u === "SHORT" ? C.down : C.neutral;
};

// ── ICONS ─────────────────────────────────────────────────────────────────────
const ICONS = {
  brief: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  news: <><path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 8h3v9a2 2 0 0 1-2 2"/><path d="M8 9h5M8 13h5"/></>,
  signals: <polyline points="3 12 7 12 10 5 14 19 17 12 21 12"/>,
  research: <><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/></>,
  chat: <path d="M4 5h16v11H9l-5 4z"/>,
  watchlist: <><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></>,
  gear: <><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></>,
};
function Icon({ name, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{ICONS[name]}</svg>
  );
}

// ── UI PRIMITIVES ─────────────────────────────────────────────────────────────
function Badge({ text, color = C.neutral }) {
  if (!text) return null;
  return (
    <span style={{
      fontSize: 11, padding: "2px 9px", borderRadius: 999, fontWeight: 600,
      background: color + "16", color, border: `1px solid ${color}33`,
      display: "inline-block", marginRight: 6, marginBottom: 4,
    }}>{text}</span>
  );
}

function Card({ children, style = {} }) {
  return (
    <div style={{
      background: C.card, borderRadius: 14, padding: 18, marginBottom: 14,
      boxShadow: "0 1px 3px rgba(15,39,71,0.07), 0 8px 24px rgba(15,39,71,0.04)", ...style,
    }}>{children}</div>
  );
}

function SectionLabel({ children, right }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{children}</div>
      {right}
    </div>
  );
}

function Expand({ summary, children }) {
  const [open, setOpen] = useState(false);
  return (
    <Card style={{ padding: 16 }}>
      <div onClick={() => setOpen(o => !o)} style={{ cursor: "pointer", position: "relative", paddingRight: 22 }}>
        {summary}
        <span style={{ position: "absolute", right: 0, top: 2, color: C.mute, fontSize: 11 }}>{open ? "▲" : "▼"}</span>
      </div>
      {open && <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.border}` }}>{children}</div>}
    </Card>
  );
}

function StatBox({ label, value }) {
  return (
    <div style={{ flex: 1, minWidth: 90, background: C.bg, borderRadius: 10, padding: "10px 8px", textAlign: "center" }}>
      <div style={{ fontSize: 11, color: C.mute, marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 12, color: C.text, fontWeight: 600, lineHeight: 1.5 }}>{value}</div>
    </div>
  );
}

function KpiTile({ label, value, sub, filled, color }) {
  return (
    <div style={{
      flex: 1, minWidth: 140, borderRadius: 14, padding: "16px 18px",
      background: filled ? `linear-gradient(135deg, ${C.navy}, ${C.navy2})` : C.card,
      color: filled ? "#fff" : C.text,
      boxShadow: "0 1px 3px rgba(15,39,71,0.07), 0 8px 24px rgba(15,39,71,0.04)",
    }}>
      <div style={{ fontSize: 12, fontWeight: 500, color: filled ? C.navyText : C.mute, marginBottom: 8 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: -0.5, color: filled ? "#fff" : color || C.text, lineHeight: 1.1 }}>{value}</div>
      {sub && <div style={{ fontSize: 12, marginTop: 6, color: filled ? C.navyText : C.mute }}>{sub}</div>}
    </div>
  );
}

function Donut({ parts, size = 150, stroke = 20, center, centerSub }) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  const r = (size - stroke) / 2, circ = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={C.bg} strokeWidth={stroke} />
        {parts.filter(p => p.value > 0).map((p, i) => {
          const len = (p.value / total) * circ;
          const el = (
            <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth={stroke}
              strokeDasharray={`${len} ${circ - len}`} strokeDashoffset={-offset} strokeLinecap="butt" />
          );
          offset += len;
          return el;
        })}
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontSize: 26, fontWeight: 800, color: C.text }}>{center}</div>
        <div style={{ fontSize: 11, color: C.mute }}>{centerSub}</div>
      </div>
    </div>
  );
}

function ConvictionBars({ sigs }) {
  const rows = [...sigs].sort((a, b) => (b.conviction || 0) - (a.conviction || 0)).slice(0, 8);
  return (
    <div>
      {rows.map((s, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 9 }}>
          <div style={{ width: 52, fontSize: 12, fontWeight: 700, color: C.text }}>{s.symbol}</div>
          <div style={{ flex: 1, height: 10, background: C.bg, borderRadius: 999, overflow: "hidden" }}>
            <div style={{ width: `${Math.min(100, s.conviction || 0)}%`, height: "100%", borderRadius: 999,
              background: signalColor(s.signal), transition: "width .6s ease" }} />
          </div>
          <div style={{ width: 40, textAlign: "right", fontSize: 12, fontWeight: 700, fontFamily: MONO, color: C.sub }}>{s.conviction}%</div>
        </div>
      ))}
    </div>
  );
}

function Pipeline({ current, done }) {
  return (
    <Card style={{ padding: "14px 18px" }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: C.mute, marginRight: 4 }}>PIPELINE</span>
        {STAGES.map((s, i) => {
          const isDone = done.includes(s.id), active = current === s.id;
          const color = isDone ? C.up : active ? C.amberDark : C.mute;
          return (
            <div key={s.id} style={{
              display: "flex", alignItems: "center", gap: 6, padding: "5px 12px", borderRadius: 999,
              border: `1px solid ${isDone || active ? color + "55" : C.border}`,
              background: isDone ? C.up + "12" : active ? C.amber + "18" : "transparent",
              color, fontSize: 12, fontWeight: 600, opacity: isDone || active ? 1 : 0.6,
            }}>
              <span>{isDone ? "✓" : i + 1}</span><span>{s.label}</span>
              {active && <span style={{ animation: "pulse 1.2s infinite" }}>…</span>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function PriceStrip({ prices, watchlist }) {
  const items = watchlist.filter(t => prices[t.symbol]);
  if (items.length === 0) return null;
  return (
    <Card>
      <SectionLabel right={<span style={{ fontSize: 11, color: C.mute }}>Prior session</span>}>Prices</SectionLabel>
      <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 4 }}>
        {items.map(t => {
          const p = prices[t.symbol];
          const chg = p.open ? ((p.close - p.open) / p.open) * 100 : 0;
          const col = chg >= 0 ? C.up : C.down;
          return (
            <div key={t.symbol} style={{ flexShrink: 0, background: C.bg, borderRadius: 10, padding: "10px 14px", minWidth: 96 }}>
              <div style={{ fontSize: 11, color: C.mute, fontWeight: 700 }}>{t.symbol}</div>
              <div style={{ fontSize: 15, fontWeight: 700, fontFamily: MONO, marginTop: 2 }}>${p.close.toFixed(2)}</div>
              <div style={{ fontSize: 11, fontWeight: 600, color: col, marginTop: 2 }}>{chg >= 0 ? "▲" : "▼"} {Math.abs(chg).toFixed(2)}%</div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

const inputStyle = {
  width: "100%", background: "#fff", border: `1px solid ${C.border}`, borderRadius: 8,
  padding: "10px 12px", color: C.text, fontSize: 14, fontFamily: FONT, marginBottom: 8,
};
const primaryButton = {
  width: "100%", padding: "11px 0", background: C.brand, border: "none", borderRadius: 10,
  color: "#fff", fontSize: 14, fontFamily: FONT, fontWeight: 600, cursor: "pointer",
};

// ── SETTINGS ──────────────────────────────────────────────────────────────────
function SettingsPanel({ account, riskPct, onSave }) {
  const [acct, setAcct] = useState(account);
  const [risk, setRisk] = useState(riskPct);
  const riskAmt = Math.round((acct * risk) / 100);
  return (
    <Card>
      <SectionLabel>Position sizing</SectionLabel>
      <div style={{ fontSize: 12, color: C.sub, marginBottom: 6 }}>Account size ($)</div>
      <input type="number" value={acct} onChange={e => setAcct(Number(e.target.value))} style={inputStyle} />
      <div style={{ display: "flex", justifyContent: "space-between", margin: "8px 0 6px" }}>
        <span style={{ fontSize: 12, color: C.sub }}>Risk per trade</span>
        <span style={{ fontSize: 12, fontWeight: 600 }}>{risk}% · ${riskAmt.toLocaleString()}</span>
      </div>
      <input type="range" min="1" max="10" value={risk} onChange={e => setRisk(Number(e.target.value))}
        style={{ width: "100%", accentColor: C.brand, marginBottom: 14 }} />
      <button onClick={() => onSave(acct, risk)} style={primaryButton}>Save</button>
    </Card>
  );
}

// ── ASK PANEL ─────────────────────────────────────────────────────────────────
function AskPanel({ prices, brief, sigs, news }) {
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Ask about the current brief, a specific ticker, positioning, or risk. I have today's prices, signals and news in context." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const send = async () => {
    if (!input.trim() || loading) return;
    const text = input.trim();
    setInput("");
    const tp = brief?.topPlay;
    const system = `You are Newsline's market analyst assistant. Today is ${TODAY}.
Prior-close prices: ${priceContext(prices)}.
Top setup: ${tp ? `${tp.symbol} ${tp.direction} ${tp.strike}` : "none yet"}. Mood: ${brief?.marketMood || "n/a"}.
Top signals: ${sigs.filter(s => s.conviction > 60).slice(0, 5).map(s => `${s.symbol}:${s.signal}(${s.conviction}%)`).join(", ") || "none"}.
Latest headlines: ${news.slice(0, 3).map(n => n.headline).join(" | ") || "none"}.
Be direct, specific and concise. State your assumptions and uncertainty plainly. This is educational analysis, not financial advice.`;
    const next = [...messages, { role: "user", content: text }];
    setMessages(next);
    setLoading(true);
    try {
      const reply = await askChat(system, next.slice(1));
      setMessages(prev => [...prev, { role: "assistant", content: reply }]);
    } catch (e) {
      setMessages(prev => [...prev, { role: "assistant", content: `Sorry, that request failed (${e.message}).` }]);
    }
    setLoading(false);
  };

  return (
    <Card>
      <SectionLabel>Ask the analyst</SectionLabel>
      <div style={{ maxHeight: 460, overflowY: "auto", marginBottom: 12 }}>
        {messages.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start", marginBottom: 10 }}>
            <div style={{
              maxWidth: "82%", padding: "10px 14px", borderRadius: 14, fontSize: 13, lineHeight: 1.7, whiteSpace: "pre-wrap",
              background: m.role === "user" ? C.navy : C.bg, color: m.role === "user" ? "#fff" : C.text,
            }}>{m.content}</div>
          </div>
        ))}
        {loading && <div style={{ fontSize: 12, color: C.mute, animation: "pulse 1.2s infinite" }}>Analyzing…</div>}
        <div ref={bottomRef} />
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && send()}
          placeholder="Ask a question…" style={{ ...inputStyle, marginBottom: 0, flex: 1 }} />
        <button onClick={send} disabled={loading} style={{ ...primaryButton, width: "auto", padding: "0 22px", background: C.amber, color: C.navy }}>Send</button>
      </div>
    </Card>
  );
}

// ── MAIN ──────────────────────────────────────────────────────────────────────
export default function Newsline() {
  const [wl, setWl] = useState(() => store.get("newsline_watchlist", DEFAULT_WATCHLIST));
  const [settings, setSettings] = useState(() => store.get("newsline_settings", { account: 10000, riskPct: 2 }));
  const [tab, setTab] = useState("brief");
  const [running, setRunning] = useState(false);
  const [current, setCurrent] = useState(null);
  const [done, setDone] = useState([]);
  const [prices, setPrices] = useState({});
  const [news, setNews] = useState([]);
  const [sigs, setSigs] = useState([]);
  const [research, setResearch] = useState([]);
  const [brief, setBrief] = useState(null);
  const [err, setErr] = useState(null);
  const [addSym, setAddSym] = useState("");
  const [addName, setAddName] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const { account, riskPct } = settings;
  const riskAmount = Math.round((account * riskPct) / 100);
  const complete = done.length === STAGES.length;
  const symbols = wl.map(t => t.symbol).join(", ");

  const run = useCallback(async () => {
    setRunning(true); setCurrent(null); setDone([]);
    setPrices({}); setNews([]); setSigs([]); setResearch([]); setBrief(null); setErr(null);
    const mark = id => setDone(d => [...d, id]);
    try {
      // 1. Prices
      setCurrent("prices");
      const live = await fetchPrices(wl.map(t => t.symbol));
      setPrices(live);
      const pctx = priceContext(live);
      mark("prices");

      // 2. News
      setCurrent("news");
      const nRaw = await ask(
        `You are a market news analyst. Return ONLY raw JSON, no markdown.
Schema: {"news":[{"headline":"string","impact":"HIGH|MEDIUM|LOW","bias":"BULL|BEAR|NEUTRAL","detail":"2-3 sentences","affects":["TICKER"],"tradeAngle":"specific idea using the live prices"}]}
Return 5-6 items. Do not invent specific events you are not confident occurred; label anything uncertain as unconfirmed. Live prices: ${pctx}`,
        `Today is ${TODAY}. Live prices: ${pctx}. Summarize the main market drivers: scheduled earnings, central bank policy, macro data, geopolitical events and sector catalysts. Tickers of interest: ${symbols}`
      );
      const nData = safeJSON(nRaw);
      setNews(nData?.news || []);
      mark("news");
      const newsCtx = (nData?.news || []).slice(0, 4).map(n => `${n.headline}[${n.bias}]`).join(" | ");

      // 3. Signals
      setCurrent("signals");
      const schema = `{"signals":[{"symbol":"string","signal":"STRONG BUY|BUY|NEUTRAL|SELL|STRONG SELL","conviction":1-100,"timeframe":"INTRADAY|2-3 DAYS|1-2 WEEKS|3-4 WEEKS","catalyst":"one line","play":"specific strike and expiry based on live prices, or SKIP","reasoning":"2 sentences"}]}`;
      const sigSystem = `You are a market scanner. Return ONLY raw JSON. Schema: ${schema}
Use ONLY these live prices for strikes: ${pctx}. ATM = current price. OTM calls 2-5% above, OTM puts 2-5% below.`;
      const half = Math.ceil(wl.length / 2);
      const s1 = safeJSON(await ask(sigSystem, `Today: ${TODAY}. Prices: ${pctx}. Context: ${newsCtx}. Signals for: ${wl.slice(0, half).map(t => t.symbol).join(", ")}.`))?.signals || [];
      const s2 = safeJSON(await ask(sigSystem, `Today: ${TODAY}. Prices: ${pctx}. Context: ${newsCtx}. Signals for: ${wl.slice(half).map(t => t.symbol).join(", ")}.`))?.signals || [];
      const allSigs = [...s1, ...s2];
      setSigs(allSigs);
      mark("signals");

      // 4. Research
      setCurrent("research");
      const rRaw = await ask(
        `You are an equity research analyst. Return ONLY raw JSON.
Schema: {"research":[{"symbol":"string","name":"string","sector":"string","potential":"HIGH|MEDIUM","timeframe":"string","thesis":"one sentence","detail":"3-4 sentences","entry":"price","target":"price","risk":"LOW|MEDIUM|HIGH"}]}
Provide 3 ideas NOT in: ${symbols}`,
        `Today: ${TODAY}. Live prices: ${pctx}. Find 3 opportunities outside: ${symbols}. Include entry and target prices.`
      );
      setResearch(safeJSON(rRaw)?.research || []);
      mark("research");

      // 5. Risk review
      setCurrent("risk");
      const topSigs = [...allSigs].sort((a, b) => (b.conviction || 0) - (a.conviction || 0)).slice(0, 5)
        .map(s => `${s.symbol}:${s.signal}(${s.conviction}%) ${s.play} [${s.timeframe}]`).join(" | ");
      const topNews = (nData?.news || []).slice(0, 3).map(n => n.headline).join(" | ");
      const bRaw = await ask(
        `You are the portfolio manager doing the final risk review. Return ONLY raw JSON.
Schema: {"headline":"string","marketMood":"RISK ON|RISK OFF|MIXED","weeklyTheme":"string","topPlay":{"symbol":"string","direction":"CALL|PUT|LONG|SHORT|SKIP","strike":"string","expiry":"string","timeframe":"string","entry":"specific timing","target":"% gain","risk":"$${riskAmount}","contracts":1-10,"conviction":1-100,"why":"2-3 sentences"},"alsoWatch":[{"symbol":"string","note":"string"}],"avoid":["string"],"riskNote":"string"}
Live prices: ${pctx}. Account: $${account}. Risk per trade: $${riskAmount} (${riskPct}%).`,
        `Today: ${TODAY}. Prices: ${pctx}. Max risk: $${riskAmount}. Top news: ${topNews}. Top signals: ${topSigs}. Build the daily brief. Size contracts to the risk budget and say so if the premium is an estimate.`
      );
      setBrief(safeJSON(bRaw));
      mark("risk");
      setTab("brief");
    } catch (e) { setErr(e.message); }
    setCurrent(null); setRunning(false);
  }, [wl, account, riskPct, riskAmount, symbols]);

  const saveSettings = (a, r) => {
    const next = { account: a, riskPct: r };
    setSettings(next); store.set("newsline_settings", next); setShowSettings(false);
  };
  const addStock = () => {
    const sym = addSym.trim().toUpperCase();
    if (!sym || wl.find(t => t.symbol === sym)) { setAddSym(""); return; }
    const next = [...wl, { symbol: sym, name: addName || sym, sector: "Custom" }];
    setWl(next); store.set("newsline_watchlist", next);
    setAddSym(""); setAddName(""); setShowAdd(false);
  };
  const removeStock = sym => {
    const next = wl.filter(t => t.symbol !== sym);
    setWl(next); store.set("newsline_watchlist", next);
  };

  const tp = brief?.topPlay;
  const tpc = tp ? dirColor(tp.direction) : C.neutral;
  const bull = sigs.filter(s => s.signal?.toUpperCase().includes("BUY")).length;
  const bear = sigs.filter(s => s.signal?.toUpperCase().includes("SELL")).length;
  const flat = Math.max(0, sigs.length - bull - bear);
  const topSig = [...sigs].sort((a, b) => (b.conviction || 0) - (a.conviction || 0))[0];
  const moodColor = brief?.marketMood === "RISK ON" ? C.up : brief?.marketMood === "RISK OFF" ? C.down : C.amberDark;

  const empty = (
    <Card>
      <div style={{ color: C.mute, fontSize: 13, textAlign: "center", padding: 28 }}>
        Run a briefing to populate this view.
      </div>
    </Card>
  );

  return (
    <div className="nl-shell">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        body{background:${C.bg}}
        @keyframes pulse{0%,100%{opacity:.35}50%{opacity:1}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
        input{outline:none} input:focus{border-color:${C.brand}!important}
        button{font-family:inherit} button:active{transform:scale(.98)}
        ::-webkit-scrollbar{height:5px;width:5px}::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:3px}
        .nl-shell{display:flex;min-height:100vh;background:${C.bg};color:${C.text};font-family:${FONT}}
        .nl-side{width:232px;flex-shrink:0;background:linear-gradient(180deg,${C.navy},#0b1d38);color:#fff;padding:22px 14px;display:flex;flex-direction:column;position:sticky;top:0;height:100vh}
        .nl-nav{display:flex;flex-direction:column;gap:4px;margin-top:26px;flex:1}
        .nl-navbtn{display:flex;align-items:center;gap:12px;padding:11px 14px;border:none;border-radius:10px;background:transparent;color:${C.navyText};font-size:14px;font-weight:500;cursor:pointer;text-align:left;transition:background .15s,color .15s}
        .nl-navbtn:hover{background:rgba(255,255,255,.07);color:#fff}
        .nl-navbtn.active{background:rgba(245,158,11,.16);color:#fff;box-shadow:inset 3px 0 0 ${C.amber}}
        .nl-main{flex:1;min-width:0;padding:26px 28px 80px;max-width:1100px}
        .nl-grid2{display:grid;grid-template-columns:1.6fr 1fr;gap:14px}
        .nl-kpis{display:flex;gap:14px;margin-bottom:14px;flex-wrap:wrap}
        .nl-runbtn{width:100%;padding:12px 0;border:none;border-radius:10px;background:${C.amber};color:${C.navy};font-size:14px;font-weight:700;cursor:pointer;transition:background .15s}
        .nl-runbtn:hover{background:#fbbf24}
        @media (max-width:860px){
          .nl-shell{flex-direction:column}
          .nl-side{width:100%;height:auto;position:static;padding:14px}
          .nl-nav{flex-direction:row;overflow-x:auto;margin-top:12px;flex:none}
          .nl-navbtn{white-space:nowrap;padding:9px 12px}
          .nl-main{padding:18px 14px 60px}
          .nl-grid2{grid-template-columns:1fr}
          .nl-sidefoot{display:none}
        }
      `}</style>

      {/* SIDEBAR */}
      <aside className="nl-side">
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 6px" }}>
          <div style={{ width: 32, height: 32, borderRadius: 9, background: C.amber, color: C.navy, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 17 }}>N</div>
          <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: -0.4 }}>Newsline</div>
        </div>
        <nav className="nl-nav">
          {NAV.map(n => (
            <button key={n.id} className={`nl-navbtn${tab === n.id ? " active" : ""}`} onClick={() => setTab(n.id)}>
              <Icon name={n.id} /> {n.label}
            </button>
          ))}
        </nav>
        <div className="nl-sidefoot">
          <button className="nl-runbtn" onClick={run} disabled={running} style={{ opacity: running ? 0.6 : 1 }}>
            {running ? "Running…" : complete ? "Refresh briefing" : "Run briefing"}
          </button>
          <button onClick={() => setShowSettings(o => !o)} className="nl-navbtn" style={{ marginTop: 10, width: "100%" }}>
            <Icon name="gear" /> Settings
          </button>
          <div style={{ fontSize: 11, color: "#6f84a6", lineHeight: 1.6, padding: "10px 6px 0" }}>
            AI-generated analysis. Not financial advice.
          </div>
        </div>
      </aside>

      {/* MAIN */}
      <main className="nl-main">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18, gap: 12, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: -0.5 }}>
              {NAV.find(n => n.id === tab)?.label === "Ask" ? "Ask the analyst" : NAV.find(n => n.id === tab)?.label}
            </div>
            <div style={{ fontSize: 13, color: C.mute, marginTop: 2 }}>{TODAY} · AI market brief</div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {complete && brief?.marketMood && <Badge text={brief.marketMood} color={moodColor} />}
            <button className="nl-runbtn nl-mobilerun" onClick={run} disabled={running}
              style={{ width: "auto", padding: "9px 18px", opacity: running ? 0.6 : 1, display: "block" }}>
              {running ? "Running…" : complete ? "Refresh" : "Run briefing"}
            </button>
          </div>
        </div>

        {showSettings && <SettingsPanel account={account} riskPct={riskPct} onSave={saveSettings} />}
        {(running || complete) && <Pipeline current={current} done={done} />}

        {err && (
          <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 12, padding: 14, marginBottom: 14, fontSize: 13, color: C.down, lineHeight: 1.6 }}>
            The briefing could not be completed: {err}. Please try again in a moment.
          </div>
        )}

        {/* KPI ROW */}
        {complete && tab === "brief" && (
          <div className="nl-kpis" style={{ animation: "fadeUp .3s ease" }}>
            <KpiTile filled label="Market mood" value={brief?.marketMood || "MIXED"} sub={brief?.weeklyTheme ? "Theme: " + brief.weeklyTheme.slice(0, 40) : undefined} />
            <KpiTile label="Bullish signals" value={bull} sub={`of ${sigs.length} scanned`} color={C.up} />
            <KpiTile label="Bearish signals" value={bear} sub={`${flat} neutral`} color={C.down} />
            <KpiTile label="Highest conviction" value={topSig ? `${topSig.conviction}%` : "—"} sub={topSig ? `${topSig.symbol} · ${topSig.signal}` : ""} color={C.amberDark} />
          </div>
        )}

        {/* BRIEF */}
        {tab === "brief" && (complete ? (
          <div style={{ animation: "fadeUp .3s ease" }}>
            {brief?.headline && (
              <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.5, borderLeft: `4px solid ${C.amber}`, paddingLeft: 14, marginBottom: 16 }}>
                {brief.headline}
              </div>
            )}

            <div className="nl-grid2">
              {tp && tp.direction !== "SKIP" ? (
                <Card style={{ borderTop: `4px solid ${tpc}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14, gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: C.mute, marginBottom: 6 }}>Top setup · illustrative</div>
                      <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: -0.5, lineHeight: 1 }}>{tp.symbol}</div>
                      <div style={{ fontSize: 14, color: tpc, fontWeight: 600, marginTop: 6 }}>{tp.direction} · {tp.strike} · {tp.expiry}</div>
                      {tp.timeframe && <div style={{ fontSize: 12, color: C.mute, marginTop: 4 }}>{tp.timeframe}</div>}
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 12, color: C.mute }}>Model confidence</div>
                      <div style={{ fontSize: 34, fontWeight: 800, color: tpc, lineHeight: 1.1 }}>{tp.conviction}%</div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
                    {[["Entry", tp.entry], ["Target", tp.target], ["Max risk", tp.risk], ["Contracts", tp.contracts]]
                      .filter(([, v]) => v).map(([l, v]) => <StatBox key={l} label={l} value={v} />)}
                  </div>
                  <div style={{ fontSize: 14, color: C.sub, lineHeight: 1.8 }}>{tp.why}</div>
                  <div style={{ fontSize: 11, color: C.mute, marginTop: 12 }}>
                    Model-generated. Premiums and levels are estimates, not quotes. Not financial advice.
                  </div>
                </Card>
              ) : (
                <Card style={{ textAlign: "center", padding: 28 }}>
                  <div style={{ fontSize: 16, fontWeight: 700 }}>No trade today</div>
                  <div style={{ fontSize: 13, color: C.sub, marginTop: 8, lineHeight: 1.7 }}>{tp?.why}</div>
                </Card>
              )}

              <Card>
                <SectionLabel>Signal breakdown</SectionLabel>
                <div style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap", justifyContent: "center" }}>
                  <Donut size={140} stroke={20} center={sigs.length} centerSub="signals"
                    parts={[{ value: bull, color: C.up }, { value: bear, color: C.down }, { value: flat, color: "#cbd5e1" }]} />
                  <div style={{ fontSize: 13 }}>
                    {[["Bullish", bull, C.up], ["Bearish", bear, C.down], ["Neutral", flat, "#cbd5e1"]].map(([l, v, c]) => (
                      <div key={l} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                        <span style={{ width: 10, height: 10, borderRadius: 3, background: c }} />
                        <span style={{ color: C.sub, minWidth: 58 }}>{l}</span>
                        <span style={{ fontWeight: 700 }}>{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            </div>

            <Card>
              <SectionLabel right={<span style={{ fontSize: 11, color: C.mute }}>Top 8 by conviction</span>}>Conviction by symbol</SectionLabel>
              {sigs.length ? <ConvictionBars sigs={sigs} /> : <div style={{ color: C.mute, fontSize: 13 }}>No signals returned.</div>}
            </Card>

            <PriceStrip prices={prices} watchlist={wl} />

            {brief?.alsoWatch?.length > 0 && (
              <Card>
                <SectionLabel>Also watching</SectionLabel>
                {brief.alsoWatch.map((w, i) => (
                  <div key={i} style={{ display: "flex", gap: 12, marginBottom: 10 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: C.brand, minWidth: 56 }}>{w.symbol}</span>
                    <span style={{ fontSize: 13, color: C.sub, lineHeight: 1.7 }}>{w.note}</span>
                  </div>
                ))}
              </Card>
            )}

            {brief?.riskNote && (
              <Card style={{ background: "#fffbeb", boxShadow: "none", border: "1px solid #fde68a" }}>
                <SectionLabel>Risk note</SectionLabel>
                <div style={{ fontSize: 13, color: "#92400e", lineHeight: 1.8 }}>{brief.riskNote}</div>
              </Card>
            )}

            {brief?.avoid?.length > 0 && (
              <Card style={{ background: "#fef2f2", boxShadow: "none", border: "1px solid #fecaca" }}>
                <SectionLabel>Avoid today</SectionLabel>
                {brief.avoid.map((a, i) => <div key={i} style={{ fontSize: 13, color: C.down, marginBottom: 6, lineHeight: 1.6 }}>• {a}</div>)}
              </Card>
            )}
          </div>
        ) : (
          <Card style={{ textAlign: "center", padding: 44, background: `linear-gradient(135deg, ${C.navy}, ${C.navy2})`, color: "#fff" }}>
            <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>Your daily market brief</div>
            <div style={{ fontSize: 14, color: C.navyText, maxWidth: 480, margin: "0 auto 22px", lineHeight: 1.7 }}>
              Pulls the latest prices, summarizes the news, scores every symbol on your watchlist, and runs a final risk review.
            </div>
            <button className="nl-runbtn" onClick={run} disabled={running} style={{ width: "auto", padding: "12px 32px", opacity: running ? 0.6 : 1 }}>
              {running ? "Running…" : "Run briefing"}
            </button>
          </Card>
        ))}

        {/* NEWS */}
        {tab === "news" && (complete ? (
          <div style={{ animation: "fadeUp .3s ease" }}>
            {news.length === 0 ? empty : news.map((item, i) => (
              <Expand key={i} summary={
                <div>
                  <div style={{ marginBottom: 6 }}>
                    <Badge text={`${item.impact || "?"} impact`} color={impactColor(item.impact)} />
                    <Badge text={item.bias} color={biasColor(item.bias)} />
                    {(item.affects || []).slice(0, 4).map(a => <Badge key={a} text={a} color={C.brand} />)}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.6 }}>{item.headline}</div>
                </div>
              }>
                <div style={{ fontSize: 13, color: C.sub, lineHeight: 1.8, marginBottom: 10 }}>{item.detail}</div>
                {item.tradeAngle && (
                  <div style={{ background: biasColor(item.bias) + "10", border: `1px solid ${biasColor(item.bias)}30`, borderRadius: 10, padding: "10px 12px" }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: biasColor(item.bias), marginBottom: 4 }}>Trade angle</div>
                    <div style={{ fontSize: 13 }}>{item.tradeAngle}</div>
                  </div>
                )}
              </Expand>
            ))}
          </div>
        ) : empty)}

        {/* SIGNALS */}
        {tab === "signals" && (complete ? (
          <div style={{ animation: "fadeUp .3s ease" }}>
            {sigs.length === 0 ? empty : [...sigs].sort((a, b) => (b.conviction || 0) - (a.conviction || 0)).map((s, i) => (
              <Expand key={i} summary={
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 15, fontWeight: 700 }}>{s.symbol}</span>
                      {prices[s.symbol] && <span style={{ fontSize: 12, color: C.mute, fontFamily: MONO }}>${prices[s.symbol].close.toFixed(2)}</span>}
                      <Badge text={s.signal} color={signalColor(s.signal)} />
                      {s.timeframe && <Badge text={s.timeframe} color={C.brand} />}
                    </div>
                    <div style={{ fontSize: 12, color: C.sub }}>{s.catalyst}</div>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0, marginRight: 10 }}>
                    <div style={{ fontSize: 22, fontWeight: 800, color: signalColor(s.signal) }}>{s.conviction}%</div>
                    <div style={{ fontSize: 11, color: C.mute }}>conviction</div>
                  </div>
                </div>
              }>
                {s.play && s.play !== "SKIP" && (
                  <div style={{ background: signalColor(s.signal) + "10", border: `1px solid ${signalColor(s.signal)}30`, borderRadius: 10, padding: "10px 12px", marginBottom: 10 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: signalColor(s.signal), marginBottom: 4 }}>Setup</div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{s.play}</div>
                  </div>
                )}
                <div style={{ fontSize: 13, color: C.sub, lineHeight: 1.8 }}>{s.reasoning}</div>
              </Expand>
            ))}
          </div>
        ) : empty)}

        {/* RESEARCH */}
        {tab === "research" && (complete ? (
          <div style={{ animation: "fadeUp .3s ease" }}>
            {research.length === 0 ? empty : research.map((r, i) => (
              <Expand key={i} summary={
                <div>
                  <div style={{ marginBottom: 6 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, marginRight: 8 }}>{r.symbol}</span>
                    <Badge text={r.sector} color={C.brand} />
                    <Badge text={`${r.potential} potential`} color={r.potential === "HIGH" ? C.up : C.warn} />
                    {r.timeframe && <Badge text={r.timeframe} color={C.mute} />}
                  </div>
                  <div style={{ fontSize: 13, color: C.sub, lineHeight: 1.6 }}>{r.thesis}</div>
                </div>
              }>
                <div style={{ fontSize: 13, color: C.sub, lineHeight: 1.8, marginBottom: 10 }}>{r.detail}</div>
                <div style={{ display: "flex", gap: 8 }}>
                  {[["Entry", r.entry], ["Target", r.target], ["Risk", r.risk]].filter(([, v]) => v)
                    .map(([l, v]) => <StatBox key={l} label={l} value={v} />)}
                </div>
              </Expand>
            ))}
          </div>
        ) : empty)}

        {/* ASK */}
        {tab === "chat" && (complete ? (
          <div style={{ animation: "fadeUp .3s ease" }}>
            <AskPanel prices={prices} brief={brief} sigs={sigs} news={news} />
          </div>
        ) : empty)}

        {/* WATCHLIST */}
        {tab === "watchlist" && (
          <div style={{ animation: "fadeUp .3s ease" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontSize: 13, color: C.mute }}>{wl.length} symbols</div>
              <button onClick={() => setShowAdd(o => !o)} style={{ background: "#fff", border: `1px solid ${C.border}`, borderRadius: 8, padding: "7px 16px", color: C.brand, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                Add symbol
              </button>
            </div>
            {showAdd && (
              <Card>
                <input value={addSym} onChange={e => setAddSym(e.target.value.toUpperCase())} placeholder="Ticker" style={inputStyle} />
                <input value={addName} onChange={e => setAddName(e.target.value)} placeholder="Company name (optional)" style={inputStyle} />
                <button onClick={addStock} style={primaryButton}>Add to watchlist</button>
              </Card>
            )}
            {wl.map(t => (
              <div key={t.symbol} style={{ display: "flex", alignItems: "center", gap: 12, background: C.card, borderRadius: 12, padding: "12px 16px", marginBottom: 8, boxShadow: "0 1px 3px rgba(15,39,71,0.06)" }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: C.brandSoft, color: C.brand, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 12 }}>
                  {t.symbol.slice(0, 4)}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{t.name}</div>
                  <div style={{ fontSize: 12, color: C.mute, marginTop: 2 }}>{t.symbol} · {t.sector}</div>
                </div>
                {prices[t.symbol] && <div style={{ fontSize: 14, fontWeight: 700, fontFamily: MONO }}>${prices[t.symbol].close.toFixed(2)}</div>}
                {!DEFAULT_WATCHLIST.find(d => d.symbol === t.symbol) && (
                  <button onClick={() => removeStock(t.symbol)} style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 6, padding: "4px 10px", color: C.down, fontSize: 12, cursor: "pointer" }}>Remove</button>
                )}
              </div>
            ))}
          </div>
        )}

        <div style={{ textAlign: "center", marginTop: 32, fontSize: 12, color: C.mute }}>
          Newsline · AI-generated analysis · Not financial advice
        </div>
      </main>
    </div>
  );
}
