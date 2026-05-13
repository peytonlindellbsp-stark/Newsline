import { useState, useCallback } from "react";

const TICKERS = [
  { symbol: "QQQ",   name: "Nasdaq 100 ETF",          sector: "INDEX",    emoji: "📊" },
  { symbol: "TQQQ",  name: "3x Nasdaq ETF",            sector: "LEVERAGE", emoji: "🚀" },
  { symbol: "SPY",   name: "S&P 500 ETF",              sector: "INDEX",    emoji: "🇺🇸" },
  { symbol: "IWM",   name: "Russell 2000",             sector: "INDEX",    emoji: "📈" },
  { symbol: "NVDA",  name: "NVIDIA Corporation",       sector: "AI/SEMI",  emoji: "🟢" },
  { symbol: "AMD",   name: "Advanced Micro Devices",   sector: "SEMI",     emoji: "🔴" },
  { symbol: "AAPL",  name: "Apple Inc",                sector: "TECH",     emoji: "🍎" },
  { symbol: "MSFT",  name: "Microsoft Corp",           sector: "TECH",     emoji: "🪟" },
  { symbol: "GOOGL", name: "Alphabet Inc",             sector: "TECH",     emoji: "🔍" },
  { symbol: "META",  name: "Meta Platforms",           sector: "TECH",     emoji: "👓" },
  { symbol: "AMZN",  name: "Amazon.com",               sector: "TECH",     emoji: "📦" },
  { symbol: "TSLA",  name: "Tesla Inc",                sector: "EV",       emoji: "⚡" },
  { symbol: "PLTR",  name: "Palantir Technologies",    sector: "AI",       emoji: "🔮" },
  { symbol: "SOXL",  name: "3x Semis ETF",             sector: "LEVERAGE", emoji: "💎" },
];

const TODAY = new Date().toLocaleDateString("en-US", {
  weekday: "long", year: "numeric", month: "long", day: "numeric"
});

// ── API CALLS ─────────────────────────────────────────────────────────────────

async function claudeWithSearch(systemPrompt, userMessage) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: systemPrompt,
      tools: [{ type: "web_search_20250305", name: "web_search" }],
      messages: [{ role: "user", content: userMessage }]
    })
  });
  const data = await res.json();
  // Extract all text blocks (web search results + final answer)
  const texts = (data.content || [])
    .filter(b => b.type === "text")
    .map(b => b.text)
    .join("\n");
  return texts;
}

async function claude(systemPrompt, userMessage) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }]
    })
  });
  const data = await res.json();
  return data.content?.find(b => b.type === "text")?.text || "";
}

function parseJSON(text) {
  try {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
  } catch {}
  try { return JSON.parse(text.replace(/```json|```/g, "").trim()); }
  catch { return null; }
}

// ── COLORS ────────────────────────────────────────────────────────────────────
const C = {
  BULL: "#00ff88", BEAR: "#ff4455", NEUTRAL: "#7777aa",
  "STRONG BUY": "#00ff88", BUY: "#00cc66",
  SELL: "#ff6644", "STRONG SELL": "#ff2233",
  CALL: "#00ff88", PUT: "#ff4455", SKIP: "#555577",
  LOW: "#00cc66", MEDIUM: "#ffaa00", HIGH: "#ff4455",
  bg: "#04040e", card: "#080814", border: "#13132a",
};

// ── PHASES ────────────────────────────────────────────────────────────────────
const PHASES = [
  { id: "news",  icon: "📰", label: "NEWS AGENT",   desc: "Searching live news for every ticker..." },
  { id: "macro", icon: "🌐", label: "MACRO AGENT",  desc: "Reading global market conditions..." },
  { id: "scan",  icon: "📡", label: "SCAN AGENT",   desc: "Generating signals for 14 tickers..." },
  { id: "brief", icon: "📋", label: "BRIEF AGENT",  desc: "Writing your morning plan..." },
];

// ── COMPONENTS ────────────────────────────────────────────────────────────────

function Dot({ on, color = "#4444ff" }) {
  return (
    <span style={{
      display: "inline-block", width: 6, height: 6, borderRadius: "50%",
      background: on ? color : "#1a1a3a",
      boxShadow: on ? `0 0 6px ${color}` : "none",
      animation: on ? "pulse 1.2s infinite" : "none",
      flexShrink: 0,
    }} />
  );
}

function PhaseBar({ curPhase, done }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 24 }}>
      {PHASES.map(p => {
        const active = curPhase === p.id;
        const isDone = done.includes(p.id);
        return (
          <div key={p.id} style={{
            display: "flex", alignItems: "center", gap: 12,
            opacity: isDone || active ? 1 : 0.2, transition: "opacity .4s",
          }}>
            <div style={{
              width: 32, height: 32, borderRadius: 8, flexShrink: 0,
              background: isDone ? "#00ff8812" : active ? "#4444ff12" : C.card,
              border: `1px solid ${isDone ? "#00ff8844" : active ? "#4444ff44" : C.border}`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 15,
            }}>
              {isDone ? "✓" : p.icon}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{
                fontSize: 10, fontWeight: 700, letterSpacing: 1.5,
                color: isDone ? "#00ff88" : active ? "#8888ff" : "#22224a"
              }}>{p.label}</div>
              {active && <div style={{ fontSize: 9, color: "#33336a", marginTop: 2, animation: "pulse 1.5s infinite" }}>{p.desc}</div>}
            </div>
            <Dot on={active} color="#4444ff" />
          </div>
        );
      })}
    </div>
  );
}

function Tag({ text, color }) {
  return (
    <span style={{
      fontSize: 8, padding: "2px 7px", borderRadius: 4,
      background: color + "18", color, border: `1px solid ${color}33`,
      fontWeight: 700, letterSpacing: 1, whiteSpace: "nowrap",
    }}>{text}</span>
  );
}

function NewsCard({ ticker, news }) {
  const [open, setOpen] = useState(false);
  if (!news) return null;
  const biasColor = C[news.bias] || C.NEUTRAL;
  return (
    <div style={{
      background: C.card, border: `1px solid ${biasColor}22`,
      borderRadius: 12, marginBottom: 8, overflow: "hidden",
      transition: "border-color .2s",
    }}>
      <div
        onClick={() => setOpen(o => !o)}
        style={{
          display: "flex", alignItems: "center", gap: 10,
          padding: "10px 12px", cursor: "pointer",
        }}
      >
        <span style={{ fontSize: 16, flexShrink: 0 }}>{TICKERS.find(t => t.symbol === ticker)?.emoji || "📊"}</span>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: "#fff", letterSpacing: 1 }}>{ticker}</span>
            <Tag text={news.bias} color={biasColor} />
            {news.hasEarnings && <Tag text="EARNINGS" color="#ffaa00" />}
            {news.hasEvent && <Tag text="EVENT" color="#aa66ff" />}
          </div>
          <div style={{ fontSize: 9, color: "#33334a" }}>{news.headline}</div>
        </div>
        <div style={{ fontSize: 11, color: biasColor, fontWeight: 700, flexShrink: 0 }}>{news.impact}</div>
        <span style={{ fontSize: 10, color: "#22224a" }}>{open ? "▲" : "▼"}</span>
      </div>
      {open && (
        <div style={{
          padding: "0 12px 12px", borderTop: `1px solid ${C.border}`,
          animation: "fadeUp .2s ease",
        }}>
          <div style={{ fontSize: 10, color: "#7777aa", lineHeight: 1.7, marginTop: 10, marginBottom: 10 }}>
            {news.summary}
          </div>
          {news.events?.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              {news.events.map((e, i) => (
                <div key={i} style={{ fontSize: 9, color: "#ffaa0099", marginBottom: 4 }}>⚡ {e}</div>
              ))}
            </div>
          )}
          {news.affects?.length > 0 && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <span style={{ fontSize: 9, color: "#333355" }}>Also affects:</span>
              {news.affects.map(a => <Tag key={a} text={a} color="#5555aa" />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MacroBanner({ macro }) {
  if (!macro) return null;
  const bc = C[macro.bias] || C.NEUTRAL;
  return (
    <div style={{
      background: `linear-gradient(135deg, ${bc}0a, ${C.card})`,
      border: `1px solid ${bc}33`, borderRadius: 14, padding: 16,
      marginBottom: 12, position: "relative", overflow: "hidden",
    }}>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 1, background: `linear-gradient(90deg,transparent,${bc}88,transparent)` }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <span style={{ fontSize: 9, color: "#222255", letterSpacing: 2 }}>🌐 MACRO PICTURE</span>
        <div style={{ display: "flex", gap: 6 }}>
          <Tag text={macro.bias} color={bc} />
          <Tag text={macro.risk + " RISK"} color={C[macro.risk] || "#888"} />
        </div>
      </div>
      <div style={{ fontSize: 11, color: "#9999cc", lineHeight: 1.7, marginBottom: 10 }}>{macro.summary}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {macro.catalysts?.map((c, i) => (
          <div key={i} style={{ fontSize: 9, color: "#444466", background: "#0a0a1a", padding: "3px 8px", borderRadius: 4 }}>⚡ {c}</div>
        ))}
      </div>
    </div>
  );
}

function TopTrade({ brief }) {
  if (!brief?.top) return null;
  const t = brief.top;
  if (t.direction === "SKIP") return (
    <div style={{ background: "#0a0a18", border: `1px solid ${C.border}`, borderRadius: 14, padding: 20, marginBottom: 12, textAlign: "center" }}>
      <div style={{ fontSize: 24, marginBottom: 8 }}>🚫</div>
      <div style={{ fontSize: 12, color: "#555577", fontWeight: 700 }}>NO TRADE TODAY</div>
      <div style={{ fontSize: 10, color: "#333355", marginTop: 6 }}>{t.why}</div>
    </div>
  );
  const dc = C[t.direction] || "#888";
  return (
    <div style={{
      background: `linear-gradient(135deg,${dc}0c,${C.card})`,
      border: `1px solid ${dc}44`, borderRadius: 14, padding: 16,
      marginBottom: 12, position: "relative", overflow: "hidden",
    }}>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg,transparent,${dc},transparent)` }} />
      <div style={{ fontSize: 9, color: dc, letterSpacing: 2, marginBottom: 12 }}>🏆 TODAY'S TRADE</div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 28, fontWeight: 900, color: "#fff", letterSpacing: 3 }}>{t.ticker}</div>
          <div style={{ fontSize: 12, color: dc, fontWeight: 700, marginTop: 2 }}>
            {t.direction} · {t.strike} · EXP {t.expiry}
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 8, color: "#333355", letterSpacing: 1 }}>CONVICTION</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: dc, lineHeight: 1 }}>{t.conviction}%</div>
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        {[{ l: "ENTRY", v: t.entry }, { l: "TARGET", v: t.target }, { l: "RISK", v: t.risk }].map(s => (
          <div key={s.l} style={{ flex: 1, background: "#00000044", borderRadius: 8, padding: "7px 4px", textAlign: "center" }}>
            <div style={{ fontSize: 8, color: "#33335a", letterSpacing: 1 }}>{s.l}</div>
            <div style={{ fontSize: 10, color: "#ccccee", fontWeight: 600, marginTop: 2 }}>{s.v}</div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 10, color: "#8888bb", lineHeight: 1.7 }}>{t.why}</div>
    </div>
  );
}

function ScanRow({ ticker, data }) {
  if (!data) return null;
  const sc = C[data.signal] || "#666";
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 10,
      padding: "8px 10px", borderRadius: 8, marginBottom: 5,
      background: data.signal?.includes("BUY") ? "#00ff880a" : data.signal?.includes("SELL") ? "#ff44440a" : "#09091a",
      border: `1px solid ${sc}1a`,
    }}>
      <span style={{ fontSize: 13, flexShrink: 0 }}>{TICKERS.find(t => t.symbol === ticker)?.emoji}</span>
      <div style={{ width: 44, fontSize: 11, fontWeight: 800, color: "#ccccee", flexShrink: 0 }}>{ticker}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 9, color: sc, fontWeight: 700, letterSpacing: 0.5 }}>{data.signal}</div>
        <div style={{ fontSize: 8, color: "#22224a", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{data.catalyst}</div>
      </div>
      {data.play && data.play !== "SKIP" && (
        <div style={{ fontSize: 8, color: "#00ff8877", fontFamily: "monospace", textAlign: "right", flexShrink: 0, maxWidth: 80, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{data.play}</div>
      )}
      <div style={{
        width: 26, height: 26, borderRadius: "50%", flexShrink: 0,
        background: sc + "18", border: `1px solid ${sc}33`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 8, fontWeight: 700, color: sc,
      }}>{data.conviction}</div>
    </div>
  );
}

// ── MAIN ──────────────────────────────────────────────────────────────────────
export default function JARVIS() {
  const [running, setRunning] = useState(false);
  const [curPhase, setCurPhase] = useState(null);
  const [done, setDone] = useState([]);
  const [newsData, setNewsData] = useState({});
  const [macro, setMacro] = useState(null);
  const [scans, setScans] = useState({});
  const [brief, setBrief] = useState(null);
  const [err, setErr] = useState(null);
  const [tab, setTab] = useState("brief");

  const complete = done.length === 4;

  const run = useCallback(async () => {
    setRunning(true); setCurPhase(null); setDone([]);
    setNewsData({}); setMacro(null); setScans({}); setBrief(null); setErr(null);

    try {
      // ── AGENT 1: NEWS — search live news for EVERY ticker ────────────────
      setCurPhase("news");

      const newsSystem = `You are a financial news analyst with web search access. For the given stock ticker, search for the latest news, upcoming earnings, economic events, and catalysts. Return ONLY raw JSON (no markdown):
{
  "bias": "BULL" | "BEAR" | "NEUTRAL",
  "impact": "🔥HIGH" | "⚡MED" | "💤LOW",
  "headline": "string (most important news in one line)",
  "summary": "string (2-3 sentences covering all key news, events, and what it means for price)",
  "hasEarnings": boolean,
  "hasEvent": boolean,
  "events": ["string (upcoming event/date)"],
  "affects": ["other tickers this news impacts"]
}`;

      // Search ALL tickers in parallel batches
      const allNews = {};
      const batch1 = TICKERS.slice(0, 7);
      const batch2 = TICKERS.slice(7);

      const fetchNews = async (t) => {
        const raw = await claudeWithSearch(newsSystem,
          `Today is ${TODAY}. Search for the latest news, events, earnings dates, analyst upgrades/downgrades, and catalysts for ${t.symbol} (${t.name}). What is happening RIGHT NOW that affects this stock's price this week?`
        );
        const parsed = parseJSON(raw);
        if (parsed) {
          allNews[t.symbol] = parsed;
          setNewsData(prev => ({ ...prev, [t.symbol]: parsed }));
        }
      };

      await Promise.all(batch1.map(fetchNews));
      await Promise.all(batch2.map(fetchNews));
      setDone(d => [...d, "news"]);

      // ── AGENT 2: MACRO — synthesize everything into market picture ───────
      setCurPhase("macro");
      const newsSummary = Object.entries(allNews)
        .map(([sym, n]) => `${sym}: ${n.bias} — ${n.headline}`)
        .join("\n");

      const macroRaw = await claudeWithSearch(
        `You are a macro strategist. Search for today's economic calendar, Fed news, geopolitical events, and market-moving data. Then synthesize with the ticker news provided. Return ONLY raw JSON:
{ "bias":"BULL"|"BEAR"|"NEUTRAL", "risk":"LOW"|"MEDIUM"|"HIGH", "summary":"string (3 sentences — today's full macro picture)", "catalysts":["string"] }`,
        `Today is ${TODAY}. Here's what's happening across all tickers:\n${newsSummary}\n\nSearch for today's economic calendar events, any Fed news, and geopolitical developments. What is the overall market bias today?`
      );
      const macroObj = parseJSON(macroRaw);
      setMacro(macroObj);
      setDone(d => [...d, "macro"]);

      // ── AGENT 3: SCAN — signal for every ticker using news + macro ───────
      setCurPhase("scan");
      const newsContext = Object.entries(allNews)
        .map(([sym, n]) => `${sym}: bias=${n.bias} impact=${n.impact} headline="${n.headline}"`)
        .join("\n");

      const scanRaw = await claude(
        `Quantitative trader. Given live news and macro context, generate trading signals. Return ONLY raw JSON object — keys are ticker symbols:
{ "SYMBOL": { "signal":"STRONG BUY"|"BUY"|"NEUTRAL"|"SELL"|"STRONG SELL", "conviction":1-100, "catalyst":"string (one line)", "play":"specific option e.g. QQQ $715C May 16 or SKIP", "risk":"LOW"|"MEDIUM"|"HIGH" } }`,
        `Today: ${TODAY}. Macro: ${JSON.stringify(macroObj)}.\n\nLive news per ticker:\n${newsContext}\n\nGenerate signals for ALL 14 tickers: ${TICKERS.map(t => t.symbol).join(", ")}. Use the live news to inform each signal. Be specific with option plays including real strikes and expiry dates.`
      );
      const scanObj = parseJSON(scanRaw);
      if (scanObj) setScans(scanObj);
      setDone(d => [...d, "scan"]);

      // ── AGENT 4: BRIEF — the morning plan ────────────────────────────────
      setCurPhase("brief");
      const topSignals = Object.entries(scanObj || {})
        .sort(([, a], [, b]) => b.conviction - a.conviction)
        .slice(0, 6)
        .map(([sym, d]) => `${sym}: ${d.signal} ${d.conviction}% — ${d.play}`)
        .join("\n");

      const briefRaw = await claude(
        `You are the head PM of a hedge fund. Write a morning briefing for a 19-year-old options trader with $150-200 risk budget. Be direct, specific, and a little personality — this isn't a robot. Return ONLY raw JSON:
{
  "headline": "string (one punchy sentence — vibe of the day, be direct)",
  "top": {
    "ticker": "string",
    "direction": "CALL"|"PUT"|"SKIP",
    "strike": "string",
    "expiry": "string",
    "entry": "string (when to enter e.g. at open 9:30 AM ET after confirming green)",
    "target": "string (% gain target)",
    "risk": "$150",
    "conviction": 1-100,
    "why": "string (2-3 sentences — explain the full thesis using today's news)"
  },
  "watch": [{"ticker":"string","note":"string"}],
  "rules": ["string","string","string"],
  "skip": ["string (tickers to avoid today and why)"]
}`,
        `Today: ${TODAY}. Macro: ${JSON.stringify(macroObj)}.\n\nTop signals:\n${topSignals}\n\nAll news context:\n${Object.entries(allNews).map(([s,n])=>`${s}: ${n.headline} — ${n.summary}`).join("\n")}\n\nBuild the full morning plan. Reference actual news events in the reasoning.`
      );
      const briefObj = parseJSON(briefRaw);
      setBrief(briefObj);
      setDone(d => [...d, "brief"]);
      setTab("brief");

    } catch (e) {
      setErr("One of the agents failed. Try refreshing.");
      console.error(e);
    }
    setCurPhase(null);
    setRunning(false);
  }, []);

  const bullCount = Object.values(newsData).filter(n => n.bias === "BULL").length;
  const bearCount = Object.values(newsData).filter(n => n.bias === "BEAR").length;

  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: "#fff", fontFamily: "'Courier New', monospace", padding: "20px 16px 60px" }}>
      <style>{`
        @keyframes pulse{0%,100%{opacity:.3}50%{opacity:1}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes scanline{0%{transform:translateY(-100%)}100%{transform:translateY(100vh)}}
        *{box-sizing:border-box;margin:0;padding:0}
        ::-webkit-scrollbar{width:2px}::-webkit-scrollbar-thumb{background:#1a1a3a;border-radius:2px}
        button:active{transform:scale(.97)}
      `}</style>

      {/* SCANLINE EFFECT */}
      {running && (
        <div style={{
          position: "fixed", top: 0, left: 0, right: 0, height: 2,
          background: "linear-gradient(90deg,transparent,#4444ff,transparent)",
          animation: "scanline 2s linear infinite", zIndex: 100, pointerEvents: "none",
        }} />
      )}

      {/* HEADER */}
      <div style={{ marginBottom: 20, animation: "fadeUp .3s ease" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
          <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: 6, color: "#fff", textShadow: "0 0 30px #4444ff44" }}>JARVIS</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span style={{ fontSize: 8, color: "#2222aa", letterSpacing: 3 }}>AI HEDGE FUND</span>
            <span style={{ fontSize: 7, color: "#111133", letterSpacing: 2 }}>v2.0 · LIVE NEWS</span>
          </div>
          {complete && (
            <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
              <div style={{ background: "#00ff8811", border: "1px solid #00ff8833", borderRadius: 6, padding: "3px 8px", fontSize: 9, color: "#00ff88" }}>
                {bullCount}🐂
              </div>
              <div style={{ background: "#ff445511", border: "1px solid #ff445533", borderRadius: 6, padding: "3px 8px", fontSize: 9, color: "#ff4455" }}>
                {bearCount}🐻
              </div>
            </div>
          )}
        </div>
        <div style={{ fontSize: 8, color: "#111133", letterSpacing: 2 }}>{TODAY.toUpperCase()}</div>
      </div>

      {/* START */}
      {!running && !complete && (
        <button onClick={run} style={{
          width: "100%", padding: "20px 0", marginBottom: 20,
          background: "linear-gradient(135deg,#0c0c22,#18184a)",
          border: "1px solid #3333aa", borderRadius: 14,
          color: "#7777ff", fontSize: 14, fontFamily: "monospace",
          cursor: "pointer", letterSpacing: 3, fontWeight: 700,
          boxShadow: "0 0 40px #3333aa22", animation: "fadeUp .4s ease",
        }}>
          ⚡ MORNING BRIEFING
        </button>
      )}

      {/* REFRESH */}
      {!running && complete && (
        <button onClick={run} style={{
          width: "100%", padding: "10px 0", marginBottom: 16,
          background: "transparent", border: `1px solid ${C.border}`,
          borderRadius: 10, color: "#22224a", fontSize: 9,
          fontFamily: "monospace", cursor: "pointer", letterSpacing: 2,
        }}>↺ REFRESH ALL</button>
      )}

      {/* PHASE BAR */}
      {(running || complete) && <PhaseBar curPhase={curPhase} done={done} />}

      {/* ERROR */}
      {err && (
        <div style={{ background: "#ff22220a", border: "1px solid #ff222233", borderRadius: 10, padding: 12, fontSize: 10, color: "#ff6666", marginBottom: 12 }}>
          ⚠️ {err}
        </div>
      )}

      {/* TAB NAV */}
      {complete && (
        <div style={{ display: "flex", gap: 6, marginBottom: 16 }}>
          {[
            { id: "brief", label: "📋 BRIEF" },
            { id: "news",  label: "📰 NEWS" },
            { id: "scans", label: "📡 SCANS" },
          ].map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              flex: 1, padding: "8px 0",
              background: tab === t.id ? "#14144a" : "transparent",
              border: `1px solid ${tab === t.id ? "#4444aa" : C.border}`,
              borderRadius: 8, color: tab === t.id ? "#8888ff" : "#22224a",
              fontSize: 9, fontFamily: "monospace", cursor: "pointer", letterSpacing: 1,
            }}>{t.label}</button>
          ))}
        </div>
      )}

      {/* ── TAB: BRIEF ── */}
      {complete && tab === "brief" && (
        <div style={{ animation: "fadeUp .4s ease" }}>
          {/* HEADLINE */}
          {brief?.headline && (
            <div style={{
              fontSize: 13, fontWeight: 700, color: "#aaaaee", marginBottom: 16,
              lineHeight: 1.6, borderLeft: "3px solid #4444ff", paddingLeft: 14,
            }}>{brief.headline}</div>
          )}
          <MacroBanner macro={macro} />
          <TopTrade brief={brief} />

          {/* WATCH */}
          {brief?.watch?.length > 0 && (
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 14, marginBottom: 12 }}>
              <div style={{ fontSize: 9, color: "#22224a", letterSpacing: 2, marginBottom: 10 }}>👁 WATCHLIST</div>
              {brief.watch.map((w, i) => (
                <div key={i} style={{ display: "flex", gap: 10, marginBottom: 8 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: "#7777ff", minWidth: 46, flexShrink: 0 }}>{w.ticker}</span>
                  <span style={{ fontSize: 10, color: "#555577", lineHeight: 1.6 }}>{w.note}</span>
                </div>
              ))}
            </div>
          )}

          {/* RULES */}
          {brief?.rules?.length > 0 && (
            <div style={{ background: "#0d0808", border: "1px solid #ff444422", borderRadius: 14, padding: 14, marginBottom: 12 }}>
              <div style={{ fontSize: 9, color: "#ff4455", letterSpacing: 2, marginBottom: 10 }}>⚠️ TODAY'S RULES</div>
              {brief.rules.map((r, i) => (
                <div key={i} style={{ fontSize: 10, color: "#664444", marginBottom: 6, lineHeight: 1.6 }}>• {r}</div>
              ))}
            </div>
          )}

          {/* SKIP */}
          {brief?.skip?.length > 0 && (
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 14 }}>
              <div style={{ fontSize: 9, color: "#333355", letterSpacing: 2, marginBottom: 10 }}>🚫 AVOID TODAY</div>
              {brief.skip.map((s, i) => (
                <div key={i} style={{ fontSize: 10, color: "#333355", marginBottom: 5 }}>• {s}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── TAB: NEWS ── */}
      {complete && tab === "news" && (
        <div style={{ animation: "fadeUp .4s ease" }}>
          <div style={{ fontSize: 9, color: "#22224a", letterSpacing: 2, marginBottom: 12 }}>
            LIVE NEWS · TAP TO EXPAND
          </div>
          {TICKERS.map(t => <NewsCard key={t.symbol} ticker={t.symbol} news={newsData[t.symbol]} />)}
        </div>
      )}

      {/* ── TAB: SCANS ── */}
      {complete && tab === "scans" && (
        <div style={{ animation: "fadeUp .4s ease" }}>
          <div style={{ fontSize: 9, color: "#22224a", letterSpacing: 2, marginBottom: 12 }}>
            ALL SIGNALS · CONVICTION OUT OF 100
          </div>
          {TICKERS.map(t => <ScanRow key={t.symbol} ticker={t.symbol} data={scans[t.symbol]} />)}
        </div>
      )}

      {/* LOADING NEWS PROGRESS */}
      {running && curPhase === "news" && Object.keys(newsData).length > 0 && (
        <div style={{ fontSize: 9, color: "#222255", textAlign: "center", marginTop: 8 }}>
          {Object.keys(newsData).length}/{TICKERS.length} TICKERS SEARCHED
        </div>
      )}

      <div style={{ textAlign: "center", marginTop: 28, fontSize: 7, color: "#0e0e22", letterSpacing: 2 }}>
        NOT FINANCIAL ADVICE · EDUCATIONAL ONLY
      </div>
    </div>
  );
}
