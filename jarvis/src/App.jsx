import { useState, useEffect, useCallback } from "react";

// ── DEFAULT WATCHLIST ─────────────────────────────────────────────────────────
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

// ── TEAM CONFIG ───────────────────────────────────────────────────────────────
const TEAM = [
  { id: "morgan", name: "MORGAN", role: "News Desk",        emoji: "📰", color: "#4488ff" },
  { id: "atlas",  name: "ATLAS",  role: "Market Scanner",   emoji: "📡", color: "#00ff88" },
  { id: "nova",   name: "NOVA",   role: "Research Division", emoji: "🔬", color: "#ff88ff" },
  { id: "rex",    name: "REX",    role: "Risk Manager",      emoji: "⚖️", color: "#ffaa00" },
];

// ── COLORS ────────────────────────────────────────────────────────────────────
const C = {
  bg: "#03030a", card: "#070711", border: "#0e0e22",
  BULL: "#00ff88", BEAR: "#ff3355", NEUTRAL: "#6666aa",
  CALL: "#00ff88", PUT: "#ff3355", SKIP: "#444466",
  LOW: "#00cc66", MEDIUM: "#ffaa00", HIGH: "#ff3355",
  "STRONG BUY": "#00ff88", BUY: "#00cc66",
  SELL: "#ff6644", "STRONG SELL": "#ff3355",
};

// ── API ───────────────────────────────────────────────────────────────────────
async function callClaude(system, user, useSearch = false) {
  const body = {
    model: "claude-sonnet-4-20250514",
    max_tokens: 1000,
    system,
    messages: [{ role: "user", content: user }],
  };
  if (useSearch) body.tools = [{ type: "web_search_20250305", name: "web_search" }];
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n");
}

function parseJSON(text) {
  try { const m = text.match(/\{[\s\S]*\}/); if (m) return JSON.parse(m[0]); } catch {}
  try { return JSON.parse(text.replace(/```json|```/g, "").trim()); } catch {}
  return null;
}

// ── STORAGE ───────────────────────────────────────────────────────────────────
async function saveWatchlist(list) {
  try { await window.storage.set("watchlist", JSON.stringify(list)); } catch {}
}
async function loadWatchlist() {
  try { const r = await window.storage.get("watchlist"); return r ? JSON.parse(r.value) : null; } catch { return null; }
}

// ── SMALL COMPONENTS ──────────────────────────────────────────────────────────
function Badge({ text, color }) {
  return (
    <span style={{
      fontSize: 8, padding: "2px 7px", borderRadius: 4, fontWeight: 700,
      letterSpacing: 1, background: color + "18", color, border: `1px solid ${color}30`,
    }}>{text}</span>
  );
}

function TeamMemberTag({ member, active, done }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 8,
      opacity: done || active ? 1 : 0.2, transition: "opacity .4s",
      marginBottom: 10,
    }}>
      <div style={{
        width: 34, height: 34, borderRadius: 8, flexShrink: 0,
        background: done ? member.color + "18" : active ? member.color + "12" : C.card,
        border: `1px solid ${done ? member.color + "55" : active ? member.color + "33" : C.border}`,
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16,
        animation: active ? "glow 1.5s infinite" : "none",
      }}>{done ? "✓" : member.emoji}</div>
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: done ? member.color : active ? member.color : "#22224a", letterSpacing: 1 }}>
          {member.name}
        </div>
        <div style={{ fontSize: 8, color: "#22224a" }}>{member.role}</div>
      </div>
      {active && <div style={{ marginLeft: "auto", width: 6, height: 6, borderRadius: "50%", background: member.color, animation: "pulse 1s infinite" }} />}
    </div>
  );
}

// ── NEWS CARD ─────────────────────────────────────────────────────────────────
function NewsCard({ item, watchlist }) {
  const [open, setOpen] = useState(false);
  const impactColor = item.impact === "HIGH" ? C.BEAR : item.impact === "MEDIUM" ? "#ffaa00" : "#4444aa";
  const biasColor = C[item.bias] || C.NEUTRAL;
  return (
    <div style={{
      background: C.card, border: `1px solid ${biasColor}22`,
      borderRadius: 12, marginBottom: 8, overflow: "hidden",
    }}>
      <div onClick={() => setOpen(o => !o)} style={{ padding: "12px 14px", cursor: "pointer" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 5 }}>
              <Badge text={item.impact + " IMPACT"} color={impactColor} />
              <Badge text={item.bias} color={biasColor} />
              {item.affects?.slice(0, 3).map(a => <Badge key={a} text={a} color="#5555aa" />)}
            </div>
            <div style={{ fontSize: 11, color: "#ccccee", lineHeight: 1.5, fontWeight: 600 }}>{item.headline}</div>
          </div>
          <span style={{ fontSize: 10, color: "#22224a", flexShrink: 0 }}>{open ? "▲" : "▼"}</span>
        </div>
      </div>
      {open && (
        <div style={{ padding: "0 14px 12px", borderTop: `1px solid ${C.border}`, animation: "fadeUp .2s ease" }}>
          <div style={{ fontSize: 10, color: "#7777aa", lineHeight: 1.8, marginTop: 10, marginBottom: 10 }}>{item.detail}</div>
          {item.tradeAngle && (
            <div style={{ background: biasColor + "0c", border: `1px solid ${biasColor}22`, borderRadius: 8, padding: "8px 10px" }}>
              <div style={{ fontSize: 8, color: biasColor, letterSpacing: 1, marginBottom: 4 }}>📐 TRADE ANGLE</div>
              <div style={{ fontSize: 10, color: biasColor + "cc" }}>{item.tradeAngle}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── SIGNAL ROW ────────────────────────────────────────────────────────────────
function SignalRow({ item, onRemove }) {
  const [open, setOpen] = useState(false);
  const sc = C[item.signal] || C.NEUTRAL;
  const ticker = item.symbol;
  return (
    <div style={{
      background: item.signal?.includes("BUY") ? "#00ff880a" : item.signal?.includes("SELL") ? "#ff33550a" : C.card,
      border: `1px solid ${sc}1a`, borderRadius: 10, marginBottom: 6, overflow: "hidden",
    }}>
      <div onClick={() => setOpen(o => !o)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", cursor: "pointer" }}>
        <span style={{ fontSize: 14 }}>{item.emoji || "📊"}</span>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: "#ddddf0", letterSpacing: 0.5 }}>{ticker}</span>
            <Badge text={item.signal} color={sc} />
            {item.timeframe && <Badge text={item.timeframe} color="#5555aa" />}
          </div>
          <div style={{ fontSize: 9, color: "#22224a", marginTop: 2 }}>{item.catalyst}</div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: sc }}>{item.conviction}%</div>
          <div style={{ fontSize: 8, color: "#22224a" }}>conviction</div>
        </div>
      </div>
      {open && (
        <div style={{ padding: "0 12px 12px", borderTop: `1px solid ${C.border}`, animation: "fadeUp .2s ease" }}>
          {item.play && item.play !== "SKIP" && (
            <div style={{ background: sc + "0c", border: `1px solid ${sc}22`, borderRadius: 8, padding: "8px 10px", marginTop: 10, marginBottom: 8 }}>
              <div style={{ fontSize: 8, color: sc, letterSpacing: 1, marginBottom: 3 }}>🎯 THE PLAY</div>
              <div style={{ fontSize: 11, color: sc, fontWeight: 700 }}>{item.play}</div>
            </div>
          )}
          <div style={{ fontSize: 10, color: "#666688", lineHeight: 1.7 }}>{item.reasoning}</div>
        </div>
      )}
    </div>
  );
}

// ── RESEARCH CARD ─────────────────────────────────────────────────────────────
function ResearchCard({ item }) {
  const [open, setOpen] = useState(false);
  const pc = C[item.potential] || "#888";
  return (
    <div style={{ background: C.card, border: `1px solid #ff88ff22`, borderRadius: 12, marginBottom: 8, overflow: "hidden" }}>
      <div onClick={() => setOpen(o => !o)} style={{ padding: "12px 14px", cursor: "pointer" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", gap: 6, marginBottom: 5, flexWrap: "wrap" }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: "#ff88ff", letterSpacing: 1 }}>{item.symbol}</span>
              <Badge text={item.sector} color="#9966ff" />
              <Badge text={item.potential + " POTENTIAL"} color={pc} />
              {item.timeframe && <Badge text={item.timeframe} color="#5555aa" />}
            </div>
            <div style={{ fontSize: 10, color: "#ccccee" }}>{item.thesis}</div>
          </div>
          <span style={{ fontSize: 10, color: "#22224a", flexShrink: 0, marginLeft: 8 }}>{open ? "▲" : "▼"}</span>
        </div>
      </div>
      {open && (
        <div style={{ padding: "0 14px 12px", borderTop: `1px solid ${C.border}`, animation: "fadeUp .2s ease" }}>
          <div style={{ fontSize: 10, color: "#7777aa", lineHeight: 1.8, marginTop: 10 }}>{item.detail}</div>
          {item.entry && (
            <div style={{ marginTop: 8, fontSize: 10, color: "#ff88ff" }}>Entry: {item.entry} · Target: {item.target} · Risk: {item.risk}</div>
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
  const [doneAgents, setDoneAgents] = useState([]);
  const [brief, setBrief] = useState(null);
  const [news, setNews] = useState([]);
  const [signals, setSignals] = useState([]);
  const [research, setResearch] = useState([]);
  const [rexNote, setRexNote] = useState(null);
  const [err, setErr] = useState(null);
  const [addTicker, setAddTicker] = useState("");
  const [addName, setAddName] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  // Load saved watchlist
  useEffect(() => {
    loadWatchlist().then(saved => { if (saved?.length) setWatchlist(saved); });
  }, []);

  const complete = doneAgents.length === 4;

  const removeTicker = useCallback(async (symbol) => {
    const next = watchlist.filter(t => t.symbol !== symbol);
    setWatchlist(next);
    await saveWatchlist(next);
  }, [watchlist]);

  const addStock = useCallback(async () => {
    if (!addTicker.trim()) return;
    const sym = addTicker.trim().toUpperCase();
    if (watchlist.find(t => t.symbol === sym)) { setAddTicker(""); return; }
    const next = [...watchlist, { symbol: sym, name: addName || sym, sector: "CUSTOM", emoji: "⭐" }];
    setWatchlist(next);
    await saveWatchlist(next);
    setAddTicker(""); setAddName(""); setShowAdd(false);
  }, [addTicker, addName, watchlist]);

  const runBriefing = useCallback(async () => {
    setRunning(true); setCurAgent(null); setDoneAgents([]);
    setBrief(null); setNews([]); setSignals([]); setResearch([]); setRexNote(null); setErr(null);

    const symbols = watchlist.map(t => t.symbol).join(", ");

    try {
      // ── MORGAN — News Desk ──────────────────────────────────────────────────
      setCurAgent("morgan");
      const morganRaw = await callClaude(
        `You are MORGAN, the News Desk analyst at TITAN hedge fund. Search for today's most important financial news, economic events, earnings, Fed news, geopolitical events. Return ONLY raw JSON:
{
  "news": [
    {
      "headline": "string (punchy, specific)",
      "impact": "HIGH"|"MEDIUM"|"LOW",
      "bias": "BULL"|"BEAR"|"NEUTRAL",
      "detail": "string (3-4 sentences — what happened, why it matters, what's next)",
      "affects": ["ticker symbols from the watchlist affected"],
      "tradeAngle": "string (specific trade idea this news creates)"
    }
  ]
}
Return 4-6 most important news items. Focus on what DIRECTLY affects these tickers: ${symbols}`,
        `Today is ${TODAY}. Search for the most important market-moving news right now. What happened overnight and this morning that affects stocks? Include: economic data releases, earnings beats/misses, Fed news, geopolitical events, sector news, analyst upgrades/downgrades. Focus on news affecting: ${symbols}`,
        true
      );
      const morganData = parseJSON(morganRaw);
      if (morganData?.news) setNews(morganData.news);
      setDoneAgents(d => [...d, "morgan"]);

      // ── ATLAS — Market Scanner ──────────────────────────────────────────────
      setCurAgent("atlas");
      const newsContext = morganData?.news?.map(n => `${n.headline} (affects: ${n.affects?.join(", ")}, bias: ${n.bias})`).join("\n") || "";
      const atlasRaw = await callClaude(
        `You are ATLAS, the Market Scanner at TITAN hedge fund. Based on current news and market conditions, generate trading signals for every ticker in the watchlist. The CEO wants to know what to buy, sell, or watch. You decide the timeframe — if the best play is intraday do that, if it's a 2-week hold say so. Return ONLY raw JSON:
{
  "signals": [
    {
      "symbol": "string",
      "signal": "STRONG BUY"|"BUY"|"NEUTRAL"|"SELL"|"STRONG SELL",
      "conviction": 1-100,
      "timeframe": "INTRADAY"|"2-3 DAYS"|"1-2 WEEKS"|"3-4 WEEKS",
      "catalyst": "string (one line — why)",
      "play": "string (specific option or stock play e.g. QQQ $715C May 21 or HOLD STOCK or SKIP)",
      "reasoning": "string (2-3 sentences)",
      "emoji": "string"
    }
  ]
}`,
        `Today is ${TODAY}. Watchlist: ${symbols}.\n\nMORGAN's news brief:\n${newsContext}\n\nGenerate signals for ALL tickers. Be specific. If news strongly affects a ticker, reflect that. Assign realistic emojis per ticker. Timeframe should match the opportunity — don't force everything to be intraday.`,
        false
      );
      const atlasData = parseJSON(atlasRaw);
      if (atlasData?.signals) setSignals(atlasData.signals);
      setDoneAgents(d => [...d, "atlas"]);

      // ── NOVA — Research Division ────────────────────────────────────────────
      setCurAgent("nova");
      const novaRaw = await callClaude(
        `You are NOVA, the Research Division at TITAN hedge fund. Your job is to find NEW opportunities OUTSIDE the current watchlist. Hunt for emerging plays, hot sectors, under-the-radar catalysts, and stocks about to make big moves. Return ONLY raw JSON:
{
  "research": [
    {
      "symbol": "string",
      "name": "string",
      "sector": "string",
      "potential": "HIGH"|"MEDIUM",
      "timeframe": "string",
      "thesis": "string (one punchy sentence — why this is interesting)",
      "detail": "string (3-4 sentences — full thesis, catalyst, risk)",
      "entry": "string",
      "target": "string",
      "risk": "string"
    }
  ]
}
Find 3 compelling new ideas. These should NOT be on the current watchlist.`,
        `Today is ${TODAY}. Current watchlist (exclude these): ${symbols}.\n\nSearch for new stock opportunities right now. Look for: stocks with earnings catalysts coming up, sector rotations, AI/tech plays not on the list, unusual options activity, analyst initiations, short squeeze setups. Find 3 high-conviction new ideas with specific entry/target/risk levels.`,
        true
      );
      const novaData = parseJSON(novaRaw);
      if (novaData?.research) setResearch(novaData.research);
      setDoneAgents(d => [...d, "nova"]);

      // ── REX — Risk Manager + CEO Brief ─────────────────────────────────────
      setCurAgent("rex");
      const topSignals = (atlasData?.signals || [])
        .sort((a, b) => b.conviction - a.conviction).slice(0, 5)
        .map(s => `${s.symbol}: ${s.signal} ${s.conviction}% — ${s.play} (${s.timeframe})`).join("\n");
      const topResearch = (novaData?.research || []).map(r => `${r.symbol}: ${r.thesis}`).join("\n");

      const rexRaw = await callClaude(
        `You are REX, the Risk Manager at TITAN hedge fund, reporting directly to the CEO. Review all team inputs and produce the CEO briefing. The CEO is a 19-year-old trader with $150-300 risk budget per trade. Be direct, no fluff, slight personality. Return ONLY raw JSON:
{
  "headline": "string (one sentence — what kind of day/week is this, be direct and punchy)",
  "marketMood": "RISK ON"|"RISK OFF"|"MIXED",
  "topPlay": {
    "symbol": "string",
    "direction": "CALL"|"PUT"|"LONG"|"SHORT"|"SKIP",
    "strike": "string (or N/A for stock)",
    "expiry": "string",
    "timeframe": "string",
    "entry": "string (specific timing)",
    "target": "string (% gain)",
    "risk": "$150",
    "conviction": 1-100,
    "why": "string (2-3 sentences — full thesis referencing actual news)"
  },
  "alsoWatch": [{"symbol":"string","note":"string"}],
  "avoid": ["string (ticker — reason)"],
  "rexNote": "string (Rex's personal risk warning for today in 1-2 sentences)",
  "weeklyTheme": "string (1 sentence — the big theme driving markets this week)"
}`,
        `Today: ${TODAY}.\n\nMORGAN's top news:\n${morganData?.news?.slice(0,3).map(n=>n.headline).join("\n") || ""}\n\nATLAS top signals:\n${topSignals}\n\nNOVA research:\n${topResearch}\n\nBuild the CEO briefing. The #1 play should be the highest conviction, clearest setup available — could be options or stock, any timeframe. Reference the actual news in the reasoning.`
      );
      const rexData = parseJSON(rexRaw);
      if (rexData) {
        setBrief(rexData);
        setRexNote(rexData.rexNote);
      }
      setDoneAgents(d => [...d, "rex"]);
      setTab("brief");

    } catch (e) {
      setErr("A team member failed. Hit refresh to retry.");
      console.error(e);
    }
    setCurAgent(null);
    setRunning(false);
  }, [watchlist]);

  const topPlay = brief?.topPlay;
  const tpColor = topPlay ? (C[topPlay.direction] || C.NEUTRAL) : C.NEUTRAL;
  const bullSig = signals.filter(s => s.signal?.includes("BUY")).length;
  const bearSig = signals.filter(s => s.signal?.includes("SELL")).length;

  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: "#fff", fontFamily: "'Courier New', monospace", padding: "20px 16px 80px" }}>
      <style>{`
        @keyframes pulse{0%,100%{opacity:.3}50%{opacity:1}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes glow{0%,100%{box-shadow:0 0 8px currentColor}50%{box-shadow:0 0 20px currentColor}}
        @keyframes scan{0%{transform:translateY(-100%)}100%{transform:translateY(100vh)}}
        *{box-sizing:border-box;margin:0;padding:0}
        ::-webkit-scrollbar{width:2px}::-webkit-scrollbar-thumb{background:#1a1a3a;border-radius:2px}
        button:active{transform:scale(.96)}
        input{outline:none}
        input::placeholder{color:#22224a}
      `}</style>

      {/* SCAN LINE */}
      {running && (
        <div style={{ position:"fixed",top:0,left:0,right:0,height:1,background:"linear-gradient(90deg,transparent,#4444ff,transparent)",animation:"scan 2s linear infinite",zIndex:999,pointerEvents:"none" }} />
      )}

      {/* HEADER */}
      <div style={{ marginBottom: 20, animation: "fadeUp .3s ease" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 4 }}>
          <div>
            <div style={{ fontSize: 32, fontWeight: 900, letterSpacing: 6, color: "#fff", textShadow: "0 0 40px #4444ff33", lineHeight: 1 }}>TITAN</div>
            <div style={{ fontSize: 8, color: "#1a1a44", letterSpacing: 3, marginTop: 2 }}>TACTICAL INTELLIGENCE FOR TRADING, ACCOUNTING & NETWORKS</div>
          </div>
          {complete && (
            <div style={{ marginLeft: "auto", display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-end" }}>
              <Badge text={brief?.marketMood || "SCANNING"} color={brief?.marketMood === "RISK ON" ? C.BULL : brief?.marketMood === "RISK OFF" ? C.BEAR : "#ffaa00"} />
              <div style={{ display: "flex", gap: 4 }}>
                <span style={{ fontSize: 9, color: C.BULL }}>▲{bullSig}</span>
                <span style={{ fontSize: 9, color: C.BEAR }}>▼{bearSig}</span>
              </div>
            </div>
          )}
        </div>
        <div style={{ fontSize: 8, color: "#111133", letterSpacing: 2 }}>{TODAY.toUpperCase()}</div>
      </div>

      {/* START BUTTON */}
      {!running && !complete && (
        <button onClick={runBriefing} style={{
          width: "100%", padding: "20px 0", marginBottom: 20,
          background: "linear-gradient(135deg,#0a0a20,#161640)",
          border: "1px solid #3333aa", borderRadius: 14,
          color: "#7777ff", fontSize: 14, fontFamily: "monospace",
          cursor: "pointer", letterSpacing: 3, fontWeight: 700,
          boxShadow: "0 0 60px #3333aa18",
        }}>⚡ ASSEMBLE THE TEAM</button>
      )}

      {/* REFRESH */}
      {!running && complete && (
        <button onClick={runBriefing} style={{
          width: "100%", padding: "10px 0", marginBottom: 16,
          background: "transparent", border: `1px solid ${C.border}`,
          borderRadius: 10, color: "#22224a", fontSize: 9,
          fontFamily: "monospace", cursor: "pointer", letterSpacing: 2,
        }}>↺ NEW BRIEFING</button>
      )}

      {/* TEAM STATUS */}
      {(running || complete) && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 14, marginBottom: 16 }}>
          <div style={{ fontSize: 8, color: "#111133", letterSpacing: 2, marginBottom: 12 }}>YOUR TEAM</div>
          {TEAM.map(m => (
            <TeamMemberTag key={m.id} member={m} active={curAgent === m.id} done={doneAgents.includes(m.id)} />
          ))}
        </div>
      )}

      {/* ERROR */}
      {err && <div style={{ background:"#ff33550a",border:`1px solid #ff335533`,borderRadius:10,padding:12,fontSize:10,color:"#ff6677",marginBottom:12 }}>⚠️ {err}</div>}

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
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              flex: 1, padding: "7px 2px",
              background: tab === t.id ? "#12124a" : "transparent",
              border: `1px solid ${tab === t.id ? "#4444aa" : C.border}`,
              borderRadius: 7, color: tab === t.id ? "#8888ff" : "#22224a",
              fontSize: 7, fontFamily: "monospace", cursor: "pointer", letterSpacing: 0.5,
            }}>{t.label}</button>
          ))}
        </div>
      )}

      {/* ── BRIEF TAB ── */}
      {complete && tab === "brief" && (
        <div style={{ animation: "fadeUp .4s ease" }}>
          {/* HEADLINE */}
          {brief?.headline && (
            <div style={{ fontSize: 14, fontWeight: 700, color: "#aaaaee", marginBottom: 16, lineHeight: 1.6, borderLeft: "3px solid #4444ff", paddingLeft: 14 }}>
              {brief.headline}
            </div>
          )}

          {/* WEEKLY THEME */}
          {brief?.weeklyTheme && (
            <div style={{ fontSize: 10, color: "#444466", marginBottom: 16, paddingLeft: 14, fontStyle: "italic" }}>
              This week: {brief.weeklyTheme}
            </div>
          )}

          {/* TOP PLAY */}
          {topPlay && topPlay.direction !== "SKIP" && (
            <div style={{
              background: `linear-gradient(135deg,${tpColor}0c,${C.card})`,
              border: `1px solid ${tpColor}44`, borderRadius: 14, padding: 16, marginBottom: 12,
              position: "relative", overflow: "hidden",
            }}>
              <div style={{ position:"absolute",top:0,left:0,right:0,height:2,background:`linear-gradient(90deg,transparent,${tpColor},transparent)` }} />
              <div style={{ fontSize: 9, color: tpColor, letterSpacing: 2, marginBottom: 12 }}>🏆 THE PLAY — REX APPROVED</div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 28, fontWeight: 900, color: "#fff", letterSpacing: 2 }}>{topPlay.symbol}</div>
                  <div style={{ fontSize: 12, color: tpColor, fontWeight: 700, marginTop: 3 }}>
                    {topPlay.direction} · {topPlay.strike !== "N/A" ? topPlay.strike : ""} {topPlay.expiry ? `· ${topPlay.expiry}` : ""}
                  </div>
                  <div style={{ fontSize: 9, color: "#444466", marginTop: 2 }}>{topPlay.timeframe}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 8, color: "#222244", letterSpacing: 1 }}>CONVICTION</div>
                  <div style={{ fontSize: 28, fontWeight: 900, color: tpColor, lineHeight: 1 }}>{topPlay.conviction}%</div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                {[{ l:"ENTRY",v:topPlay.entry},{l:"TARGET",v:topPlay.target},{l:"RISK",v:topPlay.risk}].map(s=>(
                  <div key={s.l} style={{ flex:1,background:"#00000044",borderRadius:8,padding:"7px 4px",textAlign:"center" }}>
                    <div style={{ fontSize:8,color:"#22224a",letterSpacing:1 }}>{s.l}</div>
                    <div style={{ fontSize:10,color:"#ccccee",fontWeight:600,marginTop:2 }}>{s.v}</div>
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 10, color: "#8888bb", lineHeight: 1.8 }}>{topPlay.why}</div>
            </div>
          )}

          {/* ALSO WATCH */}
          {brief?.alsoWatch?.length > 0 && (
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 14, marginBottom: 12 }}>
              <div style={{ fontSize: 9, color: "#22224a", letterSpacing: 2, marginBottom: 10 }}>👁 ALSO WATCHING</div>
              {brief.alsoWatch.map((w, i) => (
                <div key={i} style={{ display:"flex",gap:10,marginBottom:8 }}>
                  <span style={{ fontSize:11,fontWeight:800,color:"#7777ff",minWidth:50,flexShrink:0 }}>{w.symbol}</span>
                  <span style={{ fontSize:10,color:"#555577",lineHeight:1.6 }}>{w.note}</span>
                </div>
              ))}
            </div>
          )}

          {/* REX NOTE */}
          {rexNote && (
            <div style={{ background:"#ffaa0008",border:"1px solid #ffaa0033",borderRadius:14,padding:14,marginBottom:12 }}>
              <div style={{ fontSize:9,color:"#ffaa00",letterSpacing:2,marginBottom:6 }}>⚖️ REX SAYS</div>
              <div style={{ fontSize:10,color:"#aa8833",lineHeight:1.7 }}>{rexNote}</div>
            </div>
          )}

          {/* AVOID */}
          {brief?.avoid?.length > 0 && (
            <div style={{ background:C.card,border:`1px solid ${C.border}`,borderRadius:14,padding:14 }}>
              <div style={{ fontSize:9,color:"#ff3355",letterSpacing:2,marginBottom:10 }}>🚫 AVOID TODAY</div>
              {brief.avoid.map((a,i)=>(
                <div key={i} style={{ fontSize:10,color:"#553344",marginBottom:5 }}>• {a}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── NEWS TAB ── */}
      {complete && tab === "news" && (
        <div style={{ animation:"fadeUp .4s ease" }}>
          <div style={{ fontSize:9,color:"#22224a",letterSpacing:2,marginBottom:12 }}>MORGAN'S DESK · TAP TO EXPAND</div>
          {news.length === 0 ? (
            <div style={{ textAlign:"center",color:"#22224a",fontSize:10,padding:30 }}>No news loaded</div>
          ) : news.map((item,i) => <NewsCard key={i} item={item} watchlist={watchlist} />)}
        </div>
      )}

      {/* ── SIGNALS TAB ── */}
      {complete && tab === "signals" && (
        <div style={{ animation:"fadeUp .4s ease" }}>
          <div style={{ fontSize:9,color:"#22224a",letterSpacing:2,marginBottom:12 }}>ATLAS SCANNER · TAP TO EXPAND</div>
          {signals.length === 0 ? (
            <div style={{ textAlign:"center",color:"#22224a",fontSize:10,padding:30 }}>No signals loaded</div>
          ) : signals.sort((a,b)=>b.conviction-a.conviction).map((s,i) => <SignalRow key={i} item={s} />)}
        </div>
      )}

      {/* ── RESEARCH TAB ── */}
      {complete && tab === "research" && (
        <div style={{ animation:"fadeUp .4s ease" }}>
          <div style={{ fontSize:9,color:"#ff88ff",letterSpacing:2,marginBottom:4 }}>NOVA RESEARCH DIVISION</div>
          <div style={{ fontSize:8,color:"#22224a",marginBottom:12 }}>New opportunities outside your watchlist</div>
          {research.length === 0 ? (
            <div style={{ textAlign:"center",color:"#22224a",fontSize:10,padding:30 }}>No research loaded</div>
          ) : research.map((r,i) => <ResearchCard key={i} item={r} />)}
        </div>
      )}

      {/* ── WATCHLIST TAB ── */}
      {tab === "watchlist" && (
        <div style={{ animation:"fadeUp .4s ease" }}>
          <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12 }}>
            <div style={{ fontSize:9,color:"#22224a",letterSpacing:2 }}>COMPANY WATCHLIST</div>
            <button onClick={()=>setShowAdd(o=>!o)} style={{
              background:"#4444aa22",border:"1px solid #4444aa44",borderRadius:6,
              padding:"4px 10px",color:"#6666cc",fontSize:9,fontFamily:"monospace",cursor:"pointer"
            }}>+ ADD</button>
          </div>

          {showAdd && (
            <div style={{ background:C.card,border:`1px solid #4444aa44`,borderRadius:12,padding:14,marginBottom:14 }}>
              <div style={{ fontSize:9,color:"#4444aa",letterSpacing:1,marginBottom:10 }}>ADD TO WATCHLIST</div>
              <input
                value={addTicker} onChange={e=>setAddTicker(e.target.value.toUpperCase())}
                placeholder="TICKER SYMBOL"
                style={{ width:"100%",background:"#0a0a1a",border:`1px solid ${C.border}`,borderRadius:6,padding:"8px 10px",color:"#fff",fontSize:11,fontFamily:"monospace",marginBottom:8 }}
              />
              <input
                value={addName} onChange={e=>setAddName(e.target.value)}
                placeholder="Company name (optional)"
                style={{ width:"100%",background:"#0a0a1a",border:`1px solid ${C.border}`,borderRadius:6,padding:"8px 10px",color:"#fff",fontSize:11,fontFamily:"monospace",marginBottom:10 }}
              />
              <button onClick={addStock} style={{
                width:"100%",padding:"10px 0",background:"#4444aa33",border:"1px solid #4444aa55",
                borderRadius:8,color:"#8888ff",fontSize:10,fontFamily:"monospace",cursor:"pointer"
              }}>ADD TO TITAN</button>
            </div>
          )}

          {watchlist.map(t => (
            <div key={t.symbol} style={{
              display:"flex",alignItems:"center",gap:10,
              background:C.card,border:`1px solid ${C.border}`,borderRadius:10,
              padding:"10px 12px",marginBottom:6,
            }}>
              <span style={{ fontSize:14 }}>{t.emoji}</span>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:11,fontWeight:800,color:"#ddddf0",letterSpacing:0.5 }}>{t.symbol}</div>
                <div style={{ fontSize:8,color:"#22224a" }}>{t.name} · {t.sector}</div>
              </div>
              {!DEFAULT_WATCHLIST.find(d=>d.symbol===t.symbol) && (
                <button onClick={()=>removeTicker(t.symbol)} style={{
                  background:"#ff335511",border:"1px solid #ff335533",borderRadius:6,
                  padding:"3px 8px",color:"#ff3355",fontSize:8,fontFamily:"monospace",cursor:"pointer"
                }}>REMOVE</button>
              )}
            </div>
          ))}
        </div>
      )}

      <div style={{ textAlign:"center",marginTop:30,fontSize:7,color:"#0a0a1a",letterSpacing:2 }}>
        TITAN OS · NOT FINANCIAL ADVICE · EDUCATIONAL ONLY
      </div>
    </div>
  );
}
