import { useState, useEffect, useCallback } from "react";

// ── WATCHLIST ─────────────────────────────────────────────────────────────────
const DEFAULT_WATCHLIST = [
  { symbol: "QQQ",   name: "Nasdaq 100 ETF",        sector: "INDEX",    emoji: "📊" },
  { symbol: "TQQQ",  name: "3x Nasdaq ETF",          sector: "LEVERAGE", emoji: "🚀" },
  { symbol: "SPY",   name: "S&P 500 ETF",            sector: "INDEX",    emoji: "🇺🇸" },
  { symbol: "IWM",   name: "Russell 2000",           sector: "INDEX",    emoji: "📈" },
  { symbol: "NVDA",  name: "NVIDIA Corp",            sector: "AI/SEMI",  emoji: "🟢" },
  { symbol: "AMD",   name: "Advanced Micro Devices", sector: "SEMI",     emoji: "🔴" },
  { symbol: "AAPL",  name: "Apple Inc",              sector: "TECH",     emoji: "🍎" },
  { symbol: "MSFT",  name: "Microsoft Corp",         sector: "TECH",     emoji: "🪟" },
  { symbol: "GOOGL", name: "Alphabet Inc",           sector: "TECH",     emoji: "🔍" },
  { symbol: "META",  name: "Meta Platforms",         sector: "TECH",     emoji: "👓" },
  { symbol: "AMZN",  name: "Amazon.com",             sector: "TECH",     emoji: "📦" },
  { symbol: "TSLA",  name: "Tesla Inc",              sector: "EV",       emoji: "⚡" },
  { symbol: "PLTR",  name: "Palantir Technologies",  sector: "AI",       emoji: "🔮" },
  { symbol: "SOXL",  name: "3x Semis ETF",           sector: "LEVERAGE", emoji: "💎" },
  { symbol: "COIN",  name: "Coinbase",               sector: "CRYPTO",   emoji: "🪙" },
  { symbol: "MSTR",  name: "MicroStrategy",          sector: "CRYPTO",   emoji: "₿"  },
  { symbol: "CRWD",  name: "CrowdStrike",            sector: "CYBER",    emoji: "🛡️" },
  { symbol: "SMCI",  name: "Super Micro Computer",   sector: "AI/SEMI",  emoji: "🖥️" },
];

const TODAY = new Date().toLocaleDateString("en-US", {
  weekday: "long", year: "numeric", month: "long", day: "numeric"
});

const TEAM = [
  { id: "morgan", name: "MORGAN", role: "News Desk",         emoji: "📰", color: "#60a5fa" },
  { id: "atlas",  name: "ATLAS",  role: "Market Scanner",    emoji: "📡", color: "#34d399" },
  { id: "nova",   name: "NOVA",   role: "Research Division", emoji: "🔬", color: "#c084fc" },
  { id: "rex",    name: "REX",    role: "Risk & CEO Brief",  emoji: "⚖️", color: "#fbbf24" },
];

// ── ROBUST JSON PARSER ────────────────────────────────────────────────────────
function safeParseJSON(text) {
  if (!text || typeof text !== "string") return null;
  
  // Remove markdown code blocks
  let cleaned = text.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
  
  // Direct parse attempt
  try { return JSON.parse(cleaned); } catch {}
  
  // Find outermost {} using bracket matching
  try {
    let depth = 0, start = -1;
    for (let i = 0; i < cleaned.length; i++) {
      if (cleaned[i] === "{") { if (start === -1) start = i; depth++; }
      else if (cleaned[i] === "}") {
        depth--;
        if (depth === 0 && start !== -1) {
          try { return JSON.parse(cleaned.slice(start, i + 1)); } catch {}
          start = -1;
        }
      }
    }
  } catch {}

  // Try regex match for JSON object
  try {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
  } catch {}

  return null;
}

// ── API CALL ──────────────────────────────────────────────────────────────────
async function callAgent(system, user, useSearch = false) {
  const body = {
    model: "claude-sonnet-4-20250514",
    max_tokens: 1500,
    system,
    messages: [{ role: "user", content: user }],
  };
  if (useSearch) {
    body.tools = [{ type: "web_search_20250305", name: "web_search" }];
  }

  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();

  // Extract all text content blocks
  const allText = (data.content || [])
    .filter(b => b.type === "text")
    .map(b => b.text)
    .join("\n");

  return allText;
}

// ── COLORS ────────────────────────────────────────────────────────────────────
function signalColor(signal) {
  if (!signal) return "#6b7280";
  const s = signal.toUpperCase();
  if (s.includes("STRONG BUY")) return "#10b981";
  if (s.includes("BUY")) return "#34d399";
  if (s.includes("STRONG SELL")) return "#ef4444";
  if (s.includes("SELL")) return "#f87171";
  return "#6b7280";
}

function biasColor(bias) {
  if (!bias) return "#6b7280";
  const b = bias.toUpperCase();
  if (b === "BULL") return "#10b981";
  if (b === "BEAR") return "#ef4444";
  return "#6b7280";
}

function impactColor(impact) {
  if (!impact) return "#6b7280";
  const i = impact.toUpperCase();
  if (i === "HIGH") return "#ef4444";
  if (i === "MEDIUM") return "#f59e0b";
  return "#6b7280";
}

function dirColor(dir) {
  if (!dir) return "#6b7280";
  const d = dir.toUpperCase();
  if (d === "CALL" || d === "LONG") return "#10b981";
  if (d === "PUT" || d === "SHORT") return "#ef4444";
  return "#6b7280";
}

// ── STYLES ────────────────────────────────────────────────────────────────────
const S = {
  page: {
    minHeight: "100vh",
    background: "#0f1117",
    color: "#e2e8f0",
    fontFamily: "'Courier New', 'Lucida Console', monospace",
    padding: "24px 20px 80px",
    maxWidth: 900,
    margin: "0 auto",
  },
  card: {
    background: "#1a1d27",
    border: "1px solid #2d3148",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  label: {
    fontSize: 9,
    letterSpacing: 2,
    color: "#4b5563",
    marginBottom: 8,
    fontWeight: 700,
  },
  badge: (color) => ({
    fontSize: 9,
    padding: "2px 8px",
    borderRadius: 4,
    background: color + "22",
    color: color,
    border: `1px solid ${color}44`,
    fontWeight: 700,
    letterSpacing: 1,
    display: "inline-block",
    marginRight: 4,
    marginBottom: 4,
  }),
  btn: (active) => ({
    flex: 1,
    padding: "9px 4px",
    background: active ? "#1e2235" : "transparent",
    border: `1px solid ${active ? "#3d4468" : "#1f2335"}`,
    borderRadius: 8,
    color: active ? "#93c5fd" : "#374151",
    fontSize: 9,
    fontFamily: "monospace",
    cursor: "pointer",
    letterSpacing: 1,
    fontWeight: active ? 700 : 400,
  }),
};

// ── COMPONENTS ────────────────────────────────────────────────────────────────

function TeamStatus({ curAgent, done }) {
  return (
    <div style={{ ...S.card, marginBottom: 20 }}>
      <div style={S.label}>YOUR TEAM</div>
      {TEAM.map(m => {
        const active = curAgent === m.id;
        const isDone = done.includes(m.id);
        return (
          <div key={m.id} style={{
            display: "flex", alignItems: "center", gap: 12,
            marginBottom: 10, opacity: isDone || active ? 1 : 0.3,
            transition: "opacity .3s",
          }}>
            <div style={{
              width: 36, height: 36, borderRadius: 8, flexShrink: 0,
              background: isDone ? m.color + "18" : active ? m.color + "12" : "#111318",
              border: `1px solid ${isDone ? m.color + "66" : active ? m.color + "44" : "#1f2335"}`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 16,
            }}>
              {isDone ? "✓" : m.emoji}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: isDone ? m.color : active ? m.color : "#374151", letterSpacing: 1 }}>
                {m.name}
              </div>
              <div style={{ fontSize: 9, color: "#374151" }}>{m.role}</div>
            </div>
            {active && (
              <div style={{ fontSize: 9, color: m.color, animation: "pulse 1.5s infinite" }}>
                WORKING...
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function NewsCard({ item }) {
  const [open, setOpen] = useState(false);
  const ic = impactColor(item.impact);
  const bc = biasColor(item.bias);
  return (
    <div style={{ ...S.card, border: `1px solid ${ic}22`, cursor: "pointer" }} onClick={() => setOpen(o => !o)}>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        <div style={{ flex: 1 }}>
          <div style={{ marginBottom: 6 }}>
            <span style={S.badge(ic)}>{item.impact || "?"} IMPACT</span>
            <span style={S.badge(bc)}>{item.bias || "?"}</span>
            {(item.affects || []).slice(0, 4).map(a => (
              <span key={a} style={S.badge("#6366f1")}>{a}</span>
            ))}
          </div>
          <div style={{ fontSize: 12, color: "#e2e8f0", lineHeight: 1.6, fontWeight: 600 }}>
            {item.headline || "No headline"}
          </div>
        </div>
        <span style={{ color: "#374151", fontSize: 12, flexShrink: 0 }}>{open ? "▲" : "▼"}</span>
      </div>
      {open && (
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #1f2335" }}>
          <div style={{ fontSize: 11, color: "#9ca3af", lineHeight: 1.8, marginBottom: 10 }}>
            {item.detail || item.summary || "No detail available"}
          </div>
          {item.tradeAngle && (
            <div style={{ background: bc + "0f", border: `1px solid ${bc}22`, borderRadius: 8, padding: "8px 12px" }}>
              <div style={{ fontSize: 9, color: bc, letterSpacing: 1, marginBottom: 4 }}>📐 TRADE ANGLE</div>
              <div style={{ fontSize: 11, color: bc + "cc" }}>{item.tradeAngle}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SignalCard({ item }) {
  const [open, setOpen] = useState(false);
  const sc = signalColor(item.signal);
  return (
    <div style={{ ...S.card, border: `1px solid ${sc}22`, cursor: "pointer" }} onClick={() => setOpen(o => !o)}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ fontSize: 18 }}>{item.emoji || "📊"}</span>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: "#f1f5f9", letterSpacing: 1 }}>{item.symbol}</span>
            <span style={S.badge(sc)}>{item.signal}</span>
            {item.timeframe && <span style={S.badge("#6366f1")}>{item.timeframe}</span>}
          </div>
          <div style={{ fontSize: 10, color: "#6b7280" }}>{item.catalyst}</div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontSize: 18, fontWeight: 900, color: sc }}>{item.conviction}%</div>
          <div style={{ fontSize: 8, color: "#374151" }}>conviction</div>
        </div>
      </div>
      {open && (
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #1f2335" }}>
          {item.play && item.play !== "SKIP" && (
            <div style={{ background: sc + "0f", border: `1px solid ${sc}33`, borderRadius: 8, padding: "10px 12px", marginBottom: 10 }}>
              <div style={{ fontSize: 9, color: sc, letterSpacing: 1, marginBottom: 4 }}>🎯 THE PLAY</div>
              <div style={{ fontSize: 12, color: sc, fontWeight: 700 }}>{item.play}</div>
            </div>
          )}
          <div style={{ fontSize: 11, color: "#9ca3af", lineHeight: 1.8 }}>{item.reasoning}</div>
        </div>
      )}
    </div>
  );
}

function ResearchCard({ item }) {
  const [open, setOpen] = useState(false);
  const pc = item.potential === "HIGH" ? "#10b981" : "#f59e0b";
  return (
    <div style={{ ...S.card, border: "1px solid #7c3aed33", cursor: "pointer" }} onClick={() => setOpen(o => !o)}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <div style={{ flex: 1 }}>
          <div style={{ marginBottom: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: "#c084fc", letterSpacing: 1, marginRight: 8 }}>{item.symbol}</span>
            <span style={S.badge("#7c3aed")}>{item.sector}</span>
            <span style={S.badge(pc)}>{item.potential} POTENTIAL</span>
            {item.timeframe && <span style={S.badge("#6366f1")}>{item.timeframe}</span>}
          </div>
          <div style={{ fontSize: 11, color: "#e2e8f0", lineHeight: 1.6 }}>{item.thesis}</div>
        </div>
        <span style={{ color: "#374151", fontSize: 12, flexShrink: 0 }}>{open ? "▲" : "▼"}</span>
      </div>
      {open && (
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #1f2335" }}>
          <div style={{ fontSize: 11, color: "#9ca3af", lineHeight: 1.8, marginBottom: 10 }}>{item.detail}</div>
          {(item.entry || item.target) && (
            <div style={{ display: "flex", gap: 8 }}>
              {[{ l: "ENTRY", v: item.entry }, { l: "TARGET", v: item.target }, { l: "RISK", v: item.risk }].map(s => s.v ? (
                <div key={s.l} style={{ flex: 1, background: "#111318", borderRadius: 6, padding: "6px 8px", textAlign: "center" }}>
                  <div style={{ fontSize: 8, color: "#374151", letterSpacing: 1 }}>{s.l}</div>
                  <div style={{ fontSize: 10, color: "#e2e8f0", fontWeight: 600, marginTop: 2 }}>{s.v}</div>
                </div>
              ) : null)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── MAIN ──────────────────────────────────────────────────────────────────────
export default function TITAN() {
  const [watchlist, setWatchlist] = useState(DEFAULT_WATCHLIST);
  const [tab, setTab] = useState("brief");
  const [running, setRunning] = useState(false);
  const [curAgent, setCurAgent] = useState(null);
  const [done, setDone] = useState([]);
  const [news, setNews] = useState([]);
  const [signals, setSignals] = useState([]);
  const [research, setResearch] = useState([]);
  const [brief, setBrief] = useState(null);
  const [err, setErr] = useState(null);
  const [addSym, setAddSym] = useState("");
  const [addName, setAddName] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [debugLog, setDebugLog] = useState([]);

  const log = (msg) => setDebugLog(d => [...d, msg]);

  const complete = done.length === 4;
  const symbols = watchlist.map(t => t.symbol).join(", ");

  // Load watchlist from storage
  useEffect(() => {
    try {
      window.storage?.get("wl_v2").then(r => {
        if (r?.value) { try { setWatchlist(JSON.parse(r.value)); } catch {} }
      }).catch(() => {});
    } catch {}
  }, []);

  const saveWL = async (list) => {
    try { await window.storage?.set("wl_v2", JSON.stringify(list)); } catch {}
  };

  const addStock = async () => {
    if (!addSym.trim()) return;
    const sym = addSym.trim().toUpperCase();
    if (watchlist.find(t => t.symbol === sym)) { setAddSym(""); return; }
    const next = [...watchlist, { symbol: sym, name: addName || sym, sector: "CUSTOM", emoji: "⭐" }];
    setWatchlist(next);
    await saveWL(next);
    setAddSym(""); setAddName(""); setShowAdd(false);
  };

  const removeStock = async (sym) => {
    const next = watchlist.filter(t => t.symbol !== sym);
    setWatchlist(next);
    await saveWL(next);
  };

  const runBriefing = useCallback(async () => {
    setRunning(true); setCurAgent(null); setDone([]);
    setNews([]); setSignals([]); setResearch([]); setBrief(null);
    setErr(null); setDebugLog([]);

    try {
      // ── MORGAN ──────────────────────────────────────────────────────────────
      setCurAgent("morgan");
      log("Morgan starting...");

      const morganSys = `You are MORGAN, a financial news analyst. Search for today's market news and return a JSON object. IMPORTANT: Return ONLY the raw JSON object, no explanation text before or after, no markdown code blocks.

The JSON must have this exact structure:
{"news":[{"headline":"string","impact":"HIGH or MEDIUM or LOW","bias":"BULL or BEAR or NEUTRAL","detail":"2-3 sentence explanation","affects":["ticker1","ticker2"],"tradeAngle":"specific trade idea"}]}

Return 4-6 news items. Focus on tickers: ${symbols}`;

      const morganText = await callAgent(morganSys,
        `Today is ${TODAY}. Search for the most important market-moving news right now affecting stocks, especially these tickers: ${symbols}. Include economic data, earnings, Fed news, geopolitical events, analyst moves.`,
        true
      );
      log(`Morgan raw length: ${morganText.length}`);
      const morganData = safeParseJSON(morganText);
      log(`Morgan parsed: ${morganData ? "SUCCESS" : "FAILED"}`);
      if (morganData?.news?.length) {
        setNews(morganData.news);
        log(`Morgan found ${morganData.news.length} news items`);
      } else {
        // Fallback: create a basic news item
        setNews([{ headline: "Market briefing in progress - news analysis running", impact: "MEDIUM", bias: "NEUTRAL", detail: "Morgan is analyzing current market conditions.", affects: [], tradeAngle: "Monitor market open" }]);
      }
      setDone(d => [...d, "morgan"]);

      // ── ATLAS ───────────────────────────────────────────────────────────────
      setCurAgent("atlas");
      log("Atlas starting...");

      const newsHeadlines = (morganData?.news || []).map(n => `${n.headline} (${n.bias}, affects: ${(n.affects || []).join(",")})`).join("; ");

      const atlasSys = `You are ATLAS, a quantitative market analyst. Generate trading signals for a watchlist. IMPORTANT: Return ONLY raw JSON, no markdown, no explanation.

JSON structure:
{"signals":[{"symbol":"QQQ","signal":"STRONG BUY or BUY or NEUTRAL or SELL or STRONG SELL","conviction":75,"timeframe":"INTRADAY or 2-3 DAYS or 1-2 WEEKS or 3-4 WEEKS","catalyst":"one line reason","play":"specific option play like QQQ $480C May 21 or SKIP","reasoning":"2-3 sentences","emoji":"📊"}]}

Generate signals for ALL of these tickers: ${symbols}`;

      const atlasText = await callAgent(atlasSys,
        `Today is ${TODAY}. Market news: ${newsHeadlines}. Generate signals for every ticker in this list: ${symbols}. Be specific about options plays with real strikes and expiry dates. Choose timeframe based on the opportunity.`
      );
      log(`Atlas raw length: ${atlasText.length}`);
      const atlasData = safeParseJSON(atlasText);
      log(`Atlas parsed: ${atlasData ? "SUCCESS" : "FAILED"}`);
      if (atlasData?.signals?.length) {
        setSignals(atlasData.signals);
        log(`Atlas found ${atlasData.signals.length} signals`);
      }
      setDone(d => [...d, "atlas"]);

      // ── NOVA ────────────────────────────────────────────────────────────────
      setCurAgent("nova");
      log("Nova starting...");

      const novaSys = `You are NOVA, a stock research analyst finding new opportunities. IMPORTANT: Return ONLY raw JSON, no markdown, no explanation.

JSON structure:
{"research":[{"symbol":"TICKER","name":"Company Name","sector":"sector","potential":"HIGH or MEDIUM","timeframe":"timeframe","thesis":"one sentence why","detail":"3-4 sentence analysis","entry":"entry price or level","target":"price target","risk":"risk level"}]}

Find 3 compelling stock ideas NOT on this list: ${symbols}`;

      const novaText = await callAgent(novaSys,
        `Today is ${TODAY}. Find 3 new stock opportunities outside this watchlist: ${symbols}. Look for upcoming earnings catalysts, sector momentum, analyst upgrades, unusual options activity, or AI/tech plays. Be specific with entry and target prices.`,
        true
      );
      log(`Nova raw length: ${novaText.length}`);
      const novaData = safeParseJSON(novaText);
      log(`Nova parsed: ${novaData ? "SUCCESS" : "FAILED"}`);
      if (novaData?.research?.length) {
        setResearch(novaData.research);
        log(`Nova found ${novaData.research.length} research items`);
      }
      setDone(d => [...d, "nova"]);

      // ── REX ─────────────────────────────────────────────────────────────────
      setCurAgent("rex");
      log("Rex starting...");

      const topSigs = (atlasData?.signals || [])
        .sort((a, b) => (b.conviction || 0) - (a.conviction || 0))
        .slice(0, 5)
        .map(s => `${s.symbol}: ${s.signal} ${s.conviction}% — ${s.play} (${s.timeframe})`)
        .join("; ");

      const topNews = (morganData?.news || []).slice(0, 3).map(n => n.headline).join("; ");
      const topResearch = (novaData?.research || []).map(r => `${r.symbol}: ${r.thesis}`).join("; ");

      const rexSys = `You are REX, the head portfolio manager and risk officer. Write a CEO morning briefing for a 19-year-old options trader with $150-300 risk budget. Be direct and specific. IMPORTANT: Return ONLY raw JSON, no markdown, no explanation.

JSON structure:
{"headline":"one punchy sentence about today","marketMood":"RISK ON or RISK OFF or MIXED","weeklyTheme":"one sentence big picture theme","topPlay":{"symbol":"ticker","direction":"CALL or PUT or LONG or SHORT or SKIP","strike":"strike price","expiry":"expiry date","timeframe":"how long to hold","entry":"when and how to enter","target":"% profit target","risk":"$150","conviction":80,"why":"2-3 sentence thesis referencing actual news"},"alsoWatch":[{"symbol":"ticker","note":"why to watch"}],"avoid":["ticker — reason"],"rexNote":"1-2 sentence personal risk warning for today"}`;

      const rexText = await callAgent(rexSys,
        `Today: ${TODAY}. Top news: ${topNews}. Top signals: ${topSigs}. New research: ${topResearch}. Build the CEO brief. Pick the single best trade available today — could be options or stock, any timeframe. Reference real news in the reasoning.`
      );
      log(`Rex raw length: ${rexText.length}`);
      const rexData = safeParseJSON(rexText);
      log(`Rex parsed: ${rexData ? "SUCCESS" : "FAILED"}`);
      if (rexData) {
        setBrief(rexData);
        log("Rex brief set successfully");
      }
      setDone(d => [...d, "rex"]);
      setTab("brief");

    } catch (e) {
      log(`ERROR: ${e.message}`);
      setErr(`Error: ${e.message}. Check your API key and billing at console.anthropic.com`);
    }

    setCurAgent(null);
    setRunning(false);
  }, [watchlist]);

  const tp = brief?.topPlay;
  const tpc = tp ? dirColor(tp.direction) : "#6b7280";
  const bullCount = signals.filter(s => s.signal?.toUpperCase().includes("BUY")).length;
  const bearCount = signals.filter(s => s.signal?.toUpperCase().includes("SELL")).length;

  return (
    <div style={S.page}>
      <style>{`
        @keyframes pulse{0%,100%{opacity:.4}50%{opacity:1}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        *{box-sizing:border-box;margin:0;padding:0}
        ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:#2d3148;border-radius:2px}
        button:active{transform:scale(.97)}
        input{outline:none;font-family:monospace}
      `}</style>

      {/* HEADER */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
          <div>
            <div style={{ fontSize: 28, fontWeight: 900, letterSpacing: 5, color: "#f1f5f9", textShadow: "0 0 30px #3b82f633" }}>TITAN</div>
            <div style={{ fontSize: 8, color: "#1f2937", letterSpacing: 3, marginTop: 2 }}>TACTICAL INTELLIGENCE FOR TRADING, ACCOUNTING & NETWORKS</div>
          </div>
          {complete && (
            <div style={{ textAlign: "right" }}>
              <div style={S.badge(brief?.marketMood === "RISK ON" ? "#10b981" : brief?.marketMood === "RISK OFF" ? "#ef4444" : "#f59e0b")}>
                {brief?.marketMood || "MIXED"}
              </div>
              <div style={{ fontSize: 10, color: "#374151", marginTop: 4 }}>
                <span style={{ color: "#10b981" }}>▲{bullCount} </span>
                <span style={{ color: "#ef4444" }}>▼{bearCount}</span>
              </div>
            </div>
          )}
        </div>
        <div style={{ fontSize: 9, color: "#1f2937", letterSpacing: 2 }}>{TODAY.toUpperCase()}</div>
      </div>

      {/* START BUTTON */}
      {!running && !complete && (
        <button onClick={runBriefing} style={{
          width: "100%", padding: "18px 0", marginBottom: 20,
          background: "linear-gradient(135deg, #1e2235, #252a3d)",
          border: "1px solid #3b82f644", borderRadius: 12,
          color: "#93c5fd", fontSize: 14, fontFamily: "monospace",
          cursor: "pointer", letterSpacing: 3, fontWeight: 700,
          boxShadow: "0 0 40px #3b82f611",
        }}>⚡ ASSEMBLE THE TEAM</button>
      )}

      {/* REFRESH */}
      {!running && complete && (
        <button onClick={runBriefing} style={{
          width: "100%", padding: "10px 0", marginBottom: 16,
          background: "transparent", border: "1px solid #1f2335",
          borderRadius: 10, color: "#374151", fontSize: 9,
          fontFamily: "monospace", cursor: "pointer", letterSpacing: 2,
        }}>↺ NEW BRIEFING</button>
      )}

      {/* TEAM STATUS */}
      {(running || complete) && <TeamStatus curAgent={curAgent} done={done} />}

      {/* ERROR */}
      {err && (
        <div style={{ background: "#ef444411", border: "1px solid #ef444433", borderRadius: 10, padding: 14, marginBottom: 16, fontSize: 11, color: "#fca5a5", lineHeight: 1.6 }}>
          ⚠️ {err}
        </div>
      )}

      {/* TABS */}
      {complete && (
        <div style={{ display: "flex", gap: 4, marginBottom: 16 }}>
          {[
            { id: "brief",    label: "📋 BRIEF" },
            { id: "news",     label: "📰 NEWS" },
            { id: "signals",  label: "📡 SIGNALS" },
            { id: "research", label: "🔬 RESEARCH" },
            { id: "watchlist",label: "👁 WATCHLIST" },
          ].map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={S.btn(tab === t.id)}>{t.label}</button>
          ))}
        </div>
      )}

      {/* ── BRIEF TAB ── */}
      {complete && tab === "brief" && (
        <div style={{ animation: "fadeUp .4s ease" }}>
          {brief?.headline && (
            <div style={{ fontSize: 15, fontWeight: 700, color: "#c7d2fe", marginBottom: 12, lineHeight: 1.6, borderLeft: "3px solid #3b82f6", paddingLeft: 14 }}>
              {brief.headline}
            </div>
          )}
          {brief?.weeklyTheme && (
            <div style={{ fontSize: 10, color: "#4b5563", marginBottom: 20, paddingLeft: 14, fontStyle: "italic" }}>
              BIG PICTURE: {brief.weeklyTheme}
            </div>
          )}

          {/* TOP PLAY */}
          {tp && tp.direction !== "SKIP" && (
            <div style={{
              background: `linear-gradient(135deg, ${tpc}0f, #1a1d27)`,
              border: `1px solid ${tpc}44`, borderRadius: 14, padding: 20, marginBottom: 16,
              position: "relative", overflow: "hidden",
            }}>
              <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg, transparent, ${tpc}, transparent)` }} />
              <div style={S.label}>🏆 TODAY'S PLAY — REX APPROVED</div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
                <div>
                  <div style={{ fontSize: 32, fontWeight: 900, color: "#f1f5f9", letterSpacing: 3, lineHeight: 1 }}>{tp.symbol}</div>
                  <div style={{ fontSize: 13, color: tpc, fontWeight: 700, marginTop: 6 }}>
                    {tp.direction} · {tp.strike} · {tp.expiry}
                  </div>
                  {tp.timeframe && <div style={{ fontSize: 9, color: "#4b5563", marginTop: 3, letterSpacing: 1 }}>{tp.timeframe}</div>}
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 9, color: "#374151", letterSpacing: 1 }}>CONVICTION</div>
                  <div style={{ fontSize: 32, fontWeight: 900, color: tpc, lineHeight: 1.1 }}>{tp.conviction}%</div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                {[{ l: "ENTRY", v: tp.entry }, { l: "TARGET", v: tp.target }, { l: "RISK", v: tp.risk }].map(s => (
                  <div key={s.l} style={{ flex: 1, background: "#111318", borderRadius: 8, padding: "8px 6px", textAlign: "center" }}>
                    <div style={{ fontSize: 8, color: "#374151", letterSpacing: 1 }}>{s.l}</div>
                    <div style={{ fontSize: 11, color: "#e2e8f0", fontWeight: 600, marginTop: 3 }}>{s.v}</div>
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 11, color: "#94a3b8", lineHeight: 1.8 }}>{tp.why}</div>
            </div>
          )}

          {tp?.direction === "SKIP" && (
            <div style={{ ...S.card, textAlign: "center", padding: 24 }}>
              <div style={{ fontSize: 24, marginBottom: 8 }}>🚫</div>
              <div style={{ fontSize: 13, color: "#6b7280", fontWeight: 700 }}>NO TRADE TODAY</div>
              <div style={{ fontSize: 11, color: "#374151", marginTop: 8, lineHeight: 1.6 }}>{tp.why}</div>
            </div>
          )}

          {/* ALSO WATCH */}
          {brief?.alsoWatch?.length > 0 && (
            <div style={S.card}>
              <div style={S.label}>👁 ALSO WATCHING</div>
              {brief.alsoWatch.map((w, i) => (
                <div key={i} style={{ display: "flex", gap: 12, marginBottom: 10 }}>
                  <span style={{ fontSize: 12, fontWeight: 800, color: "#818cf8", minWidth: 52, flexShrink: 0 }}>{w.symbol}</span>
                  <span style={{ fontSize: 11, color: "#6b7280", lineHeight: 1.6 }}>{w.note}</span>
                </div>
              ))}
            </div>
          )}

          {/* REX NOTE */}
          {brief?.rexNote && (
            <div style={{ ...S.card, background: "#1c1a10", border: "1px solid #fbbf2433" }}>
              <div style={{ ...S.label, color: "#fbbf24" }}>⚖️ REX SAYS</div>
              <div style={{ fontSize: 11, color: "#92400e", lineHeight: 1.8 }}>{brief.rexNote}</div>
            </div>
          )}

          {/* AVOID */}
          {brief?.avoid?.length > 0 && (
            <div style={{ ...S.card, background: "#1a1215", border: "1px solid #ef444422" }}>
              <div style={{ ...S.label, color: "#ef4444" }}>🚫 AVOID TODAY</div>
              {brief.avoid.map((a, i) => (
                <div key={i} style={{ fontSize: 11, color: "#6b2737", marginBottom: 6, lineHeight: 1.6 }}>• {a}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── NEWS TAB ── */}
      {complete && tab === "news" && (
        <div style={{ animation: "fadeUp .3s ease" }}>
          <div style={S.label}>MORGAN'S DESK · TAP ANY CARD TO EXPAND</div>
          {news.length === 0 ? (
            <div style={{ ...S.card, textAlign: "center", color: "#374151", padding: 30 }}>No news loaded — try running a new briefing</div>
          ) : news.map((item, i) => <NewsCard key={i} item={item} />)}
        </div>
      )}

      {/* ── SIGNALS TAB ── */}
      {complete && tab === "signals" && (
        <div style={{ animation: "fadeUp .3s ease" }}>
          <div style={S.label}>ATLAS SCANNER · SORTED BY CONVICTION · TAP TO EXPAND</div>
          {signals.length === 0 ? (
            <div style={{ ...S.card, textAlign: "center", color: "#374151", padding: 30 }}>No signals loaded — try running a new briefing</div>
          ) : [...signals].sort((a, b) => (b.conviction || 0) - (a.conviction || 0)).map((s, i) => <SignalCard key={i} item={s} />)}
        </div>
      )}

      {/* ── RESEARCH TAB ── */}
      {complete && tab === "research" && (
        <div style={{ animation: "fadeUp .3s ease" }}>
          <div style={S.label}>NOVA RESEARCH · NEW OPPORTUNITIES OUTSIDE YOUR WATCHLIST</div>
          {research.length === 0 ? (
            <div style={{ ...S.card, textAlign: "center", color: "#374151", padding: 30 }}>No research loaded — try running a new briefing</div>
          ) : research.map((r, i) => <ResearchCard key={i} item={r} />)}
        </div>
      )}

      {/* ── WATCHLIST TAB ── */}
      {tab === "watchlist" && (
        <div style={{ animation: "fadeUp .3s ease" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div style={S.label}>COMPANY WATCHLIST ({watchlist.length} STOCKS)</div>
            <button onClick={() => setShowAdd(o => !o)} style={{
              background: "#1e2235", border: "1px solid #3d4468", borderRadius: 6,
              padding: "5px 12px", color: "#93c5fd", fontSize: 9, fontFamily: "monospace", cursor: "pointer"
            }}>+ ADD STOCK</button>
          </div>

          {showAdd && (
            <div style={{ ...S.card, border: "1px solid #3b82f644", marginBottom: 16 }}>
              <div style={S.label}>ADD TO WATCHLIST</div>
              <input value={addSym} onChange={e => setAddSym(e.target.value.toUpperCase())}
                placeholder="TICKER (e.g. META)"
                style={{ width: "100%", background: "#111318", border: "1px solid #1f2335", borderRadius: 6, padding: "9px 12px", color: "#e2e8f0", fontSize: 12, marginBottom: 8 }} />
              <input value={addName} onChange={e => setAddName(e.target.value)}
                placeholder="Company name (optional)"
                style={{ width: "100%", background: "#111318", border: "1px solid #1f2335", borderRadius: 6, padding: "9px 12px", color: "#e2e8f0", fontSize: 12, marginBottom: 12 }} />
              <button onClick={addStock} style={{
                width: "100%", padding: "10px 0", background: "#1e2235", border: "1px solid #3b82f644",
                borderRadius: 8, color: "#93c5fd", fontSize: 11, fontFamily: "monospace", cursor: "pointer"
              }}>ADD TO TITAN</button>
            </div>
          )}

          {watchlist.map(t => (
            <div key={t.symbol} style={{ ...S.card, display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 18 }}>{t.emoji}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: "#e2e8f0", letterSpacing: 0.5 }}>{t.symbol}</div>
                <div style={{ fontSize: 9, color: "#374151", marginTop: 2 }}>{t.name} · {t.sector}</div>
              </div>
              {!DEFAULT_WATCHLIST.find(d => d.symbol === t.symbol) && (
                <button onClick={() => removeStock(t.symbol)} style={{
                  background: "#ef444411", border: "1px solid #ef444433", borderRadius: 6,
                  padding: "4px 10px", color: "#ef4444", fontSize: 8, fontFamily: "monospace", cursor: "pointer"
                }}>REMOVE</button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* DEBUG LOG (only shown if there's an error) */}
      {err && debugLog.length > 0 && (
        <div style={{ ...S.card, marginTop: 16, background: "#0a0c12" }}>
          <div style={S.label}>DEBUG LOG</div>
          {debugLog.map((l, i) => (
            <div key={i} style={{ fontSize: 9, color: "#374151", marginBottom: 3, fontFamily: "monospace" }}>{l}</div>
          ))}
        </div>
      )}

      <div style={{ textAlign: "center", marginTop: 32, fontSize: 8, color: "#111318", letterSpacing: 2 }}>
        TITAN OS · NOT FINANCIAL ADVICE · EDUCATIONAL ONLY
      </div>
    </div>
  );
}
