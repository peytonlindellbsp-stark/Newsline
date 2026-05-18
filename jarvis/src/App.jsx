import { useState, useEffect, useCallback, useRef } from "react";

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
  { id: "prices", name: "PULSE",  role: "Live Price Feed",   emoji: "💹", color: "#22d3ee" },
  { id: "morgan", name: "MORGAN", role: "News Desk",         emoji: "📰", color: "#60a5fa" },
  { id: "atlas",  name: "ATLAS",  role: "Market Scanner",    emoji: "📡", color: "#34d399" },
  { id: "nova",   name: "NOVA",   role: "Research Division", emoji: "🔬", color: "#c084fc" },
  { id: "rex",    name: "REX",    role: "Risk & CEO Brief",  emoji: "⚖️", color: "#fbbf24" },
];

// ── JSON PARSER ───────────────────────────────────────────────────────────────
function safeJSON(text) {
  if (!text) return null;
  let t = text.replace(/```json/gi, "").replace(/```/g, "").trim();
  try { return JSON.parse(t); } catch {}
  try {
    let d = 0, s = -1;
    for (let i = 0; i < t.length; i++) {
      if (t[i] === "{") { if (s < 0) s = i; d++; }
      else if (t[i] === "}") {
        if (--d === 0 && s >= 0) {
          try { return JSON.parse(t.slice(s, i + 1)); } catch { s = -1; }
        }
      }
    }
  } catch {}
  try { const m = t.match(/\{[\s\S]+\}/); if (m) return JSON.parse(m[0]); } catch {}
  return null;
}

// ── API ───────────────────────────────────────────────────────────────────────
async function fetchPrices(symbols) {
  try {
    const r = await fetch("/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "prices", symbols }),
    });
    const d = await r.json();
    return d.prices || {};
  } catch { return {}; }
}

async function ask(system, user) {
  const r = await fetch("/api/chat", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-5", max_tokens: 2000,
      system, messages: [{ role: "user", content: user }],
    }),
  });
  if (!r.ok) throw new Error(`API ${r.status}`);
  const d = await r.json();
  if (d.error) throw new Error(d.error.message || JSON.stringify(d.error));
  return (d.content || []).filter(b => b.type === "text").map(b => b.text).join("\n");
}

async function askChat(messages) {
  const r = await fetch("/api/chat", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-5", max_tokens: 1000,
      system: `You are the TITAN AI hedge fund team. You are direct, specific, and speak like a seasoned trader. Answer questions about trades, market conditions, positions, and strategy. Be concise — no fluff. If asked about a specific trade, give a direct yes/no/hold with reasoning. Today is ${TODAY}.`,
      messages,
    }),
  });
  if (!r.ok) throw new Error(`API ${r.status}`);
  const d = await r.json();
  if (d.error) throw new Error(d.error.message || JSON.stringify(d.error));
  return (d.content || []).filter(b => b.type === "text").map(b => b.text).join("\n");
}

function buildPriceContext(prices) {
  return Object.entries(prices).map(([sym, p]) => `${sym}:$${p.close.toFixed(2)}`).join(", ");
}

// ── COLORS ────────────────────────────────────────────────────────────────────
const sigCol = s => { if (!s) return "#94a3b8"; const u = s.toUpperCase(); if (u.includes("STRONG BUY")) return "#10b981"; if (u.includes("BUY")) return "#34d399"; if (u.includes("STRONG SELL")) return "#ef4444"; if (u.includes("SELL")) return "#f87171"; return "#94a3b8"; };
const biasCol = b => { if (!b) return "#94a3b8"; const u = b.toUpperCase(); return u === "BULL" ? "#10b981" : u === "BEAR" ? "#ef4444" : "#94a3b8"; };
const impCol  = i => { if (!i) return "#94a3b8"; const u = i.toUpperCase(); return u === "HIGH" ? "#ef4444" : u === "MEDIUM" ? "#f59e0b" : "#94a3b8"; };
const dirCol  = d => { if (!d) return "#94a3b8"; const u = d.toUpperCase(); return (u === "CALL" || u === "LONG") ? "#10b981" : (u === "PUT" || u === "SHORT") ? "#ef4444" : "#94a3b8"; };

// ── SMALL COMPONENTS ──────────────────────────────────────────────────────────
function Bdg({ text, color }) {
  if (!text) return null;
  return <span style={{ fontSize:10, padding:"2px 8px", borderRadius:4, background:color+"25", color, border:`1px solid ${color}50`, fontWeight:700, letterSpacing:0.5, display:"inline-block", marginRight:4, marginBottom:4 }}>{text}</span>;
}

function Card({ children, borderColor="#2d3748", style={} }) {
  return <div style={{ background:"#161b27", border:`1px solid ${borderColor}`, borderRadius:12, padding:16, marginBottom:10, ...style }}>{children}</div>;
}

function Expand({ summary, children, borderColor="#2d3748" }) {
  const [open, setOpen] = useState(false);
  return (
    <Card borderColor={borderColor}>
      <div onClick={() => setOpen(o=>!o)} style={{ cursor:"pointer" }}>
        {summary}
        <span style={{ float:"right", color:"#64748b", fontSize:13, marginTop:2 }}>{open?"▲":"▼"}</span>
      </div>
      {open && <div style={{ marginTop:12, paddingTop:12, borderTop:"1px solid #1e293b" }}>{children}</div>}
    </Card>
  );
}

function TeamStatus({ cur, done }) {
  return (
    <Card style={{ marginBottom:20 }}>
      <div style={{ fontSize:9, letterSpacing:2, color:"#64748b", marginBottom:12, fontWeight:700 }}>YOUR TEAM</div>
      {TEAM.map(m => {
        const active = cur===m.id, isDone = done.includes(m.id);
        return (
          <div key={m.id} style={{ display:"flex", alignItems:"center", gap:12, marginBottom:10, opacity:isDone||active?1:0.25, transition:"opacity .3s" }}>
            <div style={{ width:38, height:38, borderRadius:8, flexShrink:0, background:isDone?m.color+"20":active?m.color+"15":"#0f1117", border:`1px solid ${isDone?m.color+"70":active?m.color+"50":"#1e293b"}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:17 }}>
              {isDone?"✓":m.emoji}
            </div>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:12, fontWeight:700, color:isDone?m.color:active?m.color:"#475569", letterSpacing:1 }}>{m.name}</div>
              <div style={{ fontSize:9, color:"#475569", marginTop:1 }}>{m.role}</div>
            </div>
            {active && <div style={{ fontSize:9, color:m.color, animation:"pulse 1.5s infinite" }}>LOADING...</div>}
          </div>
        );
      })}
    </Card>
  );
}

function PriceTicker({ prices, watchlist }) {
  if (!prices || Object.keys(prices).length === 0) return null;
  return (
    <div style={{ background:"#0d1117", border:"1px solid #1e293b", borderRadius:10, padding:"10px 14px", marginBottom:14, overflowX:"auto", whiteSpace:"nowrap" }}>
      <div style={{ fontSize:8, color:"#334155", letterSpacing:2, marginBottom:8, fontWeight:700 }}>💹 LIVE PRICES</div>
      <div style={{ display:"flex", gap:16 }}>
        {watchlist.filter(t=>prices[t.symbol]).map(t=>(
          <div key={t.symbol} style={{ flexShrink:0, textAlign:"center" }}>
            <div style={{ fontSize:10, fontWeight:700, color:"#94a3b8" }}>{t.symbol}</div>
            <div style={{ fontSize:12, fontWeight:800, color:"#22d3ee" }}>${prices[t.symbol]?.close?.toFixed(2)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── SETTINGS PANEL ────────────────────────────────────────────────────────────
function Settings({ account, setAccount, riskPct, setRiskPct, onSave }) {
  const [localAcct, setLocalAcct] = useState(account);
  const [localRisk, setLocalRisk] = useState(riskPct);
  const riskAmt = Math.round((localAcct * localRisk) / 100);

  return (
    <Card style={{ border:"1px solid #22d3ee30", marginBottom:16 }}>
      <div style={{ fontSize:9, letterSpacing:2, color:"#22d3ee", marginBottom:14, fontWeight:700 }}>⚙️ ACCOUNT SETTINGS</div>
      <div style={{ marginBottom:12 }}>
        <div style={{ fontSize:9, color:"#64748b", letterSpacing:1, marginBottom:6 }}>ACCOUNT SIZE</div>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <span style={{ color:"#64748b", fontSize:14 }}>$</span>
          <input
            type="number"
            value={localAcct}
            onChange={e => setLocalAcct(Number(e.target.value))}
            style={{ flex:1, background:"#0f1117", border:"1px solid #1e293b", borderRadius:8, padding:"10px 14px", color:"#e2e8f0", fontSize:14, fontFamily:"monospace", fontWeight:700 }}
          />
        </div>
      </div>
      <div style={{ marginBottom:14 }}>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
          <span style={{ fontSize:9, color:"#64748b", letterSpacing:1 }}>RISK PER TRADE</span>
          <span style={{ fontSize:9, color:"#10b981", fontWeight:700 }}>{localRisk}% = ${riskAmt.toLocaleString()}</span>
        </div>
        <input
          type="range" min="1" max="25" value={localRisk}
          onChange={e => setLocalRisk(Number(e.target.value))}
          style={{ width:"100%", accentColor:"#3b82f6" }}
        />
        <div style={{ display:"flex", justifyContent:"space-between", marginTop:4 }}>
          <span style={{ fontSize:8, color:"#334155" }}>1% (conservative)</span>
          <span style={{ fontSize:8, color:"#334155" }}>25% (aggressive)</span>
        </div>
      </div>
      <div style={{ background:"#0f1117", borderRadius:8, padding:"10px 14px", marginBottom:14, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <span style={{ fontSize:10, color:"#64748b" }}>Max per trade:</span>
        <span style={{ fontSize:16, fontWeight:900, color:"#10b981" }}>${riskAmt.toLocaleString()}</span>
      </div>
      <button onClick={() => { setAccount(localAcct); setRiskPct(localRisk); onSave(localAcct, localRisk); }} style={{
        width:"100%", padding:"10px 0", background:"#1e2538",
        border:"1px solid #3b82f640", borderRadius:8,
        color:"#93c5fd", fontSize:11, fontFamily:"monospace", cursor:"pointer", fontWeight:700,
      }}>SAVE SETTINGS</button>
    </Card>
  );
}

// ── TEAM CHAT ─────────────────────────────────────────────────────────────────
function TeamChat({ prices, brief, sigs, news }) {
  const [messages, setMessages] = useState([
    { role: "assistant", content: "TITAN team online. Ask me anything — positions, plays, market conditions, strategy. What do you need?" }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setInput("");

    const priceCtx = buildPriceContext(prices);
    const briefCtx = brief ? `Current top play: ${brief.topPlay?.symbol} ${brief.topPlay?.direction} ${brief.topPlay?.strike}. Market mood: ${brief.marketMood}. ${brief.headline}` : "No briefing run yet.";
    const sigCtx = sigs.length > 0 ? sigs.filter(s=>s.conviction>60).slice(0,5).map(s=>`${s.symbol}:${s.signal}(${s.conviction}%)`).join(", ") : "No signals yet.";
    const newsCtx = news.length > 0 ? news.slice(0,3).map(n=>n.headline).join(" | ") : "No news loaded.";

    const systemContext = `You are the TITAN AI hedge fund team — Morgan (news), Atlas (signals), Nova (research), Rex (risk). Today: ${TODAY}. Live prices: ${priceCtx}. Current brief: ${briefCtx}. Top signals: ${sigCtx}. Latest news: ${newsCtx}. Be direct and specific. Give exact strikes, percentages, and timing when relevant. Never say "it depends" — make a call.`;

    const newMessages = [...messages, { role: "user", content: userMsg }];
    setMessages(newMessages);
    setLoading(true);

    try {
      const apiMessages = newMessages.map(m => ({ role: m.role, content: m.content }));
      const response = await askChat([
        { role: "user", content: `[CONTEXT: ${systemContext}]\n\n${userMsg}` },
        ...apiMessages.slice(1),
      ]);
      setMessages(prev => [...prev, { role: "assistant", content: response }]);
    } catch (e) {
      setMessages(prev => [...prev, { role: "assistant", content: `Error: ${e.message}` }]);
    }
    setLoading(false);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", height:"100%" }}>
      <div style={{ fontSize:9, letterSpacing:2, color:"#64748b", marginBottom:12, fontWeight:700 }}>💬 TEAM CHAT — ASK ANYTHING</div>
      <div style={{ flex:1, overflowY:"auto", marginBottom:12, maxHeight:500 }}>
        {messages.map((m, i) => (
          <div key={i} style={{
            marginBottom:12,
            display:"flex",
            flexDirection: m.role==="user" ? "row-reverse" : "row",
            gap:8, alignItems:"flex-start",
          }}>
            {m.role==="assistant" && (
              <div style={{ width:28, height:28, borderRadius:6, background:"#fbbf2420", border:"1px solid #fbbf2440", display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, flexShrink:0 }}>⚖️</div>
            )}
            <div style={{
              maxWidth:"80%",
              background: m.role==="user" ? "#1e2538" : "#161b27",
              border: `1px solid ${m.role==="user" ? "#3b4568" : "#1e293b"}`,
              borderRadius:10, padding:"10px 14px",
            }}>
              {m.role==="assistant" && (
                <div style={{ fontSize:8, color:"#fbbf24", letterSpacing:1, marginBottom:6, fontWeight:700 }}>TITAN TEAM</div>
              )}
              <div style={{ fontSize:11, color: m.role==="user" ? "#93c5fd" : "#cbd5e1", lineHeight:1.8, whiteSpace:"pre-wrap" }}>
                {m.content}
              </div>
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display:"flex", gap:8, alignItems:"flex-start", marginBottom:12 }}>
            <div style={{ width:28, height:28, borderRadius:6, background:"#fbbf2420", border:"1px solid #fbbf2440", display:"flex", alignItems:"center", justifyContent:"center", fontSize:13 }}>⚖️</div>
            <div style={{ background:"#161b27", border:"1px solid #1e293b", borderRadius:10, padding:"10px 14px" }}>
              <div style={{ fontSize:11, color:"#fbbf24", animation:"pulse 1.5s infinite" }}>Team analyzing...</div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <div style={{ display:"flex", gap:8 }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key==="Enter" && send()}
          placeholder="Ask your team anything..."
          style={{ flex:1, background:"#0f1117", border:"1px solid #1e293b", borderRadius:8, padding:"10px 14px", color:"#e2e8f0", fontSize:11, fontFamily:"monospace" }}
        />
        <button onClick={send} disabled={loading} style={{
          padding:"10px 16px", background:"#1e2538",
          border:"1px solid #3b4568", borderRadius:8,
          color:"#93c5fd", fontSize:11, fontFamily:"monospace",
          cursor:loading?"not-allowed":"pointer", fontWeight:700,
        }}>SEND</button>
      </div>
    </div>
  );
}

// ── MAIN ──────────────────────────────────────────────────────────────────────
export default function TITAN() {
  const [wl, setWl]             = useState(DEFAULT_WATCHLIST);
  const [tab, setTab]           = useState("brief");
  const [running, setRunning]   = useState(false);
  const [cur, setCur]           = useState(null);
  const [done, setDone]         = useState([]);
  const [prices, setPrices]     = useState({});
  const [news, setNews]         = useState([]);
  const [sigs, setSigs]         = useState([]);
  const [research, setRes]      = useState([]);
  const [brief, setBrief]       = useState(null);
  const [err, setErr]           = useState(null);
  const [addSym, setAddSym]     = useState("");
  const [addName, setAddName]   = useState("");
  const [showAdd, setShowAdd]   = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [account, setAccount]   = useState(1000);
  const [riskPct, setRiskPct]   = useState(15);

  const riskAmount = Math.round((account * riskPct) / 100);

  useEffect(() => {
    try {
      window.storage?.get("titan_wl").then(r => { if (r?.value) try { setWl(JSON.parse(r.value)); } catch {} }).catch(()=>{});
      window.storage?.get("titan_settings").then(r => { if (r?.value) { const s = JSON.parse(r.value); setAccount(s.account||1000); setRiskPct(s.riskPct||15); } }).catch(()=>{});
    } catch {}
  }, []);

  const saveWl = async l => { try { await window.storage?.set("titan_wl", JSON.stringify(l)); } catch {} };
  const saveSettings = async (acct, risk) => { try { await window.storage?.set("titan_settings", JSON.stringify({ account:acct, riskPct:risk })); } catch {} };

  const complete = done.length === 5;
  const symbols  = wl.map(t => t.symbol).join(", ");

  const run = useCallback(async () => {
    setRunning(true); setCur(null); setDone([]);
    setPrices({}); setNews([]); setSigs([]); setRes([]); setBrief(null); setErr(null);

    try {
      // ── PULSE ──────────────────────────────────────────────────────────────
      setCur("prices");
      const livePrices = await fetchPrices(wl.map(t => t.symbol));
      setPrices(livePrices);
      const priceCtx = buildPriceContext(livePrices);
      setDone(d => [...d, "prices"]);

      // ── MORGAN ─────────────────────────────────────────────────────────────
      setCur("morgan");
      const mRaw = await ask(
        `You are MORGAN, TITAN's news analyst. Return ONLY raw JSON, no markdown.
Schema: {"news":[{"headline":"string","impact":"HIGH|MEDIUM|LOW","bias":"BULL|BEAR|NEUTRAL","detail":"2-3 sentences","affects":["TICKER"],"tradeAngle":"specific trade idea with real prices"}]}
Return 5-6 items. Live prices: ${priceCtx}`,
        `Today is ${TODAY}. Live prices: ${priceCtx}. Analyze market conditions: NVDA earnings May 20, upcoming earnings, Fed policy, geopolitical events, sector catalysts. Use actual prices for trade angles. Tickers: ${symbols}`
      );
      const mData = safeJSON(mRaw);
      setNews(mData?.news || []);
      setDone(d => [...d, "morgan"]);
      const newsCtx = (mData?.news||[]).slice(0,4).map(n=>`${n.headline}[${n.bias}]`).join(" | ");

      // ── ATLAS batch 1 ──────────────────────────────────────────────────────
      setCur("atlas");
      const sigSchema = `{"signals":[{"symbol":"string","signal":"STRONG BUY|BUY|NEUTRAL|SELL|STRONG SELL","conviction":1-100,"timeframe":"INTRADAY|2-3 DAYS|1-2 WEEKS|3-4 WEEKS","catalyst":"one line","play":"real strike e.g. NVDA $115C May 23 or SKIP","reasoning":"2 sentences","emoji":"📊"}]}`;

      const a1Raw = await ask(
        `You are ATLAS, TITAN's market scanner. Return ONLY raw JSON. Schema: ${sigSchema}
CRITICAL: Use ONLY these live prices for strikes: ${priceCtx}. ATM = current price. OTM calls = 2-5% above. OTM puts = 2-5% below.`,
        `Today: ${TODAY}. LIVE PRICES: ${priceCtx}. Context: ${newsCtx}. Signals for: ${wl.slice(0,9).map(t=>t.symbol).join(", ")}. Use exact live prices for strikes.`
      );
      const sigs1 = safeJSON(a1Raw)?.signals || [];

      const a2Raw = await ask(
        `You are ATLAS, TITAN's market scanner. Return ONLY raw JSON. Schema: ${sigSchema}
CRITICAL: Use ONLY these live prices for strikes: ${priceCtx}. ATM = current price. OTM calls = 2-5% above. OTM puts = 2-5% below.`,
        `Today: ${TODAY}. LIVE PRICES: ${priceCtx}. Context: ${newsCtx}. Signals for: ${wl.slice(9).map(t=>t.symbol).join(", ")}. Use exact live prices for strikes.`
      );
      const sigs2 = safeJSON(a2Raw)?.signals || [];
      const allSigs = [...sigs1, ...sigs2];
      setSigs(allSigs);
      setDone(d => [...d, "atlas"]);

      // ── NOVA ───────────────────────────────────────────────────────────────
      setCur("nova");
      const nRaw = await ask(
        `You are NOVA, TITAN's research division. Return ONLY raw JSON.
Schema: {"research":[{"symbol":"string","name":"string","sector":"string","potential":"HIGH|MEDIUM","timeframe":"string","thesis":"one sentence","detail":"3-4 sentences","entry":"real price","target":"real price","risk":"LOW|MEDIUM|HIGH"}]}
3 ideas NOT in: ${symbols}`,
        `Today: ${TODAY}. Live prices: ${priceCtx}. Find 3 opportunities outside: ${symbols}. Real entry/target prices.`
      );
      setRes(safeJSON(nRaw)?.research || []);
      setDone(d => [...d, "nova"]);

      // ── REX ────────────────────────────────────────────────────────────────
      setCur("rex");
      const topSigs = allSigs.sort((a,b)=>(b.conviction||0)-(a.conviction||0)).slice(0,5).map(s=>`${s.symbol}:${s.signal}(${s.conviction}%) ${s.play} [${s.timeframe}]`).join(" | ");
      const topNews = (mData?.news||[]).slice(0,3).map(n=>n.headline).join(" | ");

      const rRaw = await ask(
        `You are REX, TITAN's head portfolio manager. Return ONLY raw JSON.
Schema: {"headline":"string","marketMood":"RISK ON|RISK OFF|MIXED","weeklyTheme":"string","topPlay":{"symbol":"string","direction":"CALL|PUT|LONG|SHORT|SKIP","strike":"real strike","expiry":"string","timeframe":"string","entry":"specific timing","target":"% gain","risk":"$${riskAmount}","contracts":1-10,"conviction":1-100,"why":"2-3 sentences"},"alsoWatch":[{"symbol":"string","note":"string"}],"avoid":["string"],"rexNote":"string"}
CRITICAL live prices: ${priceCtx}. Trader account: $${account}. Risk per trade: $${riskAmount} (${riskPct}%).`,
        `Today: ${TODAY}. LIVE PRICES: ${priceCtx}. Account: $${account}. Max risk: $${riskAmount}. TOP NEWS: ${topNews}. TOP SIGNALS: ${topSigs}. Build CEO brief. Use real prices for strikes. Include contracts count based on budget.`
      );
      setBrief(safeJSON(rRaw));
      setDone(d => [...d, "rex"]);
      setTab("brief");

    } catch(e) { setErr(e.message); }
    setCur(null); setRunning(false);
  }, [wl, account, riskPct, riskAmount]);

  const addStock = async () => {
    const sym = addSym.trim().toUpperCase();
    if (!sym || wl.find(t=>t.symbol===sym)) { setAddSym(""); return; }
    const next = [...wl, { symbol:sym, name:addName||sym, sector:"CUSTOM", emoji:"⭐" }];
    setWl(next); await saveWl(next);
    setAddSym(""); setAddName(""); setShowAdd(false);
  };

  const removeStock = async sym => { const next = wl.filter(t=>t.symbol!==sym); setWl(next); await saveWl(next); };

  const tp  = brief?.topPlay;
  const tpc = tp ? dirCol(tp.direction) : "#94a3b8";
  const bull = sigs.filter(s=>s.signal?.toUpperCase().includes("BUY")).length;
  const bear = sigs.filter(s=>s.signal?.toUpperCase().includes("SELL")).length;

  const tabStyle = active => ({
    flex:1, padding:"9px 0",
    background: active?"#1e2538":"transparent",
    border:`1px solid ${active?"#3b4568":"#1e293b"}`,
    borderRadius:8, color:active?"#93c5fd":"#64748b",
    fontSize:9, fontFamily:"monospace", cursor:"pointer",
    letterSpacing:0.5, fontWeight:active?700:400,
  });

  const inputStyle = { width:"100%", background:"#0f1117", border:"1px solid #1e293b", borderRadius:8, padding:"10px 14px", color:"#e2e8f0", fontSize:12, fontFamily:"monospace", marginBottom:8 };

  return (
    <div style={{ minHeight:"100vh", background:"#0f1117", color:"#e2e8f0", fontFamily:"'Courier New',monospace", padding:"20px 16px 80px", width:"100%" }}>
      <style>{`
        *{box-sizing:border-box;margin:0;padding:0}
        @keyframes pulse{0%,100%{opacity:.3}50%{opacity:1}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
        ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:#1e293b;border-radius:2px}
        button:active{transform:scale(.97)}
        input::placeholder{color:#475569}
        input{outline:none}
        input[type=range]{-webkit-appearance:none;height:4px;background:#1e293b;border-radius:2px}
        input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border-radius:50%;background:#3b82f6;cursor:pointer}
      `}</style>

      {/* HEADER */}
      <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:16 }}>
        <div>
          <div style={{ fontSize:30, fontWeight:900, letterSpacing:5, color:"#f1f5f9" }}>TITAN</div>
          <div style={{ fontSize:8, color:"#334155", letterSpacing:2, marginTop:2 }}>TACTICAL INTELLIGENCE FOR TRADING, ACCOUNTING & NETWORKS</div>
          <div style={{ fontSize:9, color:"#334155", marginTop:2 }}>{TODAY.toUpperCase()}</div>
        </div>
        <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:6 }}>
          {complete && (
            <span style={{ fontSize:10, padding:"3px 10px", borderRadius:4, fontWeight:700, background:brief?.marketMood==="RISK ON"?"#10b98125":"#ef444425", color:brief?.marketMood==="RISK ON"?"#10b981":"#ef4444", border:`1px solid ${brief?.marketMood==="RISK ON"?"#10b98150":"#ef444450"}` }}>
              {brief?.marketMood||"MIXED"}
            </span>
          )}
          <button onClick={()=>setShowSettings(o=>!o)} style={{ background:"#1e2538", border:"1px solid #22d3ee30", borderRadius:6, padding:"4px 10px", color:"#22d3ee", fontSize:9, fontFamily:"monospace", cursor:"pointer" }}>
            ⚙️ ${account.toLocaleString()}
          </button>
          {complete && (
            <div style={{ fontSize:10 }}>
              <span style={{ color:"#10b981", marginRight:6 }}>▲{bull}</span>
              <span style={{ color:"#ef4444" }}>▼{bear}</span>
            </div>
          )}
        </div>
      </div>

      {/* SETTINGS PANEL */}
      {showSettings && (
        <Settings
          account={account} setAccount={setAccount}
          riskPct={riskPct} setRiskPct={setRiskPct}
          onSave={(a, r) => { saveSettings(a, r); setShowSettings(false); }}
        />
      )}

      {/* START */}
      {!running && !complete && (
        <button onClick={run} style={{ width:"100%", padding:"18px 0", marginBottom:20, background:"linear-gradient(135deg,#1a2035,#1e2845)", border:"1px solid #3b82f660", borderRadius:12, color:"#93c5fd", fontSize:14, fontFamily:"monospace", cursor:"pointer", letterSpacing:3, fontWeight:700 }}>
          ⚡ ASSEMBLE THE TEAM
        </button>
      )}

      {/* REFRESH */}
      {!running && complete && (
        <button onClick={run} style={{ width:"100%", padding:"9px 0", marginBottom:14, background:"transparent", border:"1px solid #1e293b", borderRadius:9, color:"#475569", fontSize:9, fontFamily:"monospace", cursor:"pointer", letterSpacing:2 }}>
          ↺ NEW BRIEFING
        </button>
      )}

      {/* TEAM STATUS */}
      {(running||complete) && <TeamStatus cur={cur} done={done} />}

      {/* PRICE TICKER */}
      {Object.keys(prices).length>0 && <PriceTicker prices={prices} watchlist={wl} />}

      {/* ERROR */}
      {err && (
        <div style={{ background:"#ef444415", border:"1px solid #ef444440", borderRadius:10, padding:14, marginBottom:14, fontSize:11, color:"#fca5a5", lineHeight:1.7 }}>
          ⚠️ {err}
          <div style={{ fontSize:9, color:"#7f1d1d", marginTop:6 }}>Check: console.anthropic.com → Billing → API key in Vercel</div>
        </div>
      )}

      {/* TABS */}
      {complete && (
        <div style={{ display:"flex", gap:4, marginBottom:14 }}>
          {[{id:"brief",l:"📋 BRIEF"},{id:"news",l:"📰 NEWS"},{id:"signals",l:"📡 SIGNALS"},{id:"research",l:"🔬 RESEARCH"},{id:"chat",l:"💬 CHAT"},{id:"watchlist",l:"👁 LIST"}].map(t=>(
            <button key={t.id} onClick={()=>setTab(t.id)} style={tabStyle(tab===t.id)}>{t.l}</button>
          ))}
        </div>
      )}

      {/* ── BRIEF ── */}
      {complete && tab==="brief" && (
        <div style={{ animation:"fadeUp .3s ease" }}>
          {brief?.headline && <div style={{ fontSize:15, fontWeight:700, color:"#c7d2fe", marginBottom:10, lineHeight:1.6, borderLeft:"3px solid #3b82f6", paddingLeft:14 }}>{brief.headline}</div>}
          {brief?.weeklyTheme && <div style={{ fontSize:10, color:"#64748b", marginBottom:18, paddingLeft:14, fontStyle:"italic" }}>BIG PICTURE: {brief.weeklyTheme}</div>}

          {tp && tp.direction!=="SKIP" && (
            <div style={{ background:`linear-gradient(135deg,${tpc}12,#161b27)`, border:`1px solid ${tpc}50`, borderRadius:14, padding:20, marginBottom:14, position:"relative", overflow:"hidden" }}>
              <div style={{ position:"absolute", top:0, left:0, right:0, height:2, background:`linear-gradient(90deg,transparent,${tpc},transparent)` }}/>
              <div style={{ fontSize:9, color:tpc, letterSpacing:2, marginBottom:12, fontWeight:700 }}>🏆 TODAY'S PLAY — REX APPROVED</div>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:14 }}>
                <div>
                  <div style={{ fontSize:34, fontWeight:900, color:"#f1f5f9", letterSpacing:3, lineHeight:1 }}>{tp.symbol}</div>
                  <div style={{ fontSize:13, color:tpc, fontWeight:700, marginTop:6 }}>{tp.direction} · {tp.strike} · {tp.expiry}</div>
                  {tp.timeframe && <div style={{ fontSize:9, color:"#64748b", marginTop:4, letterSpacing:1 }}>{tp.timeframe}</div>}
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontSize:9, color:"#64748b", letterSpacing:1 }}>CONVICTION</div>
                  <div style={{ fontSize:34, fontWeight:900, color:tpc, lineHeight:1.1 }}>{tp.conviction}%</div>
                </div>
              </div>
              <div style={{ display:"flex", gap:8, marginBottom:14 }}>
                {[{l:"ENTRY",v:tp.entry},{l:"TARGET",v:tp.target},{l:"RISK",v:tp.risk},{l:"CONTRACTS",v:tp.contracts}].filter(s=>s.v).map(s=>(
                  <div key={s.l} style={{ flex:1, background:"#0f1117", borderRadius:8, padding:"8px 6px", textAlign:"center" }}>
                    <div style={{ fontSize:8, color:"#64748b", letterSpacing:1 }}>{s.l}</div>
                    <div style={{ fontSize:11, color:"#e2e8f0", fontWeight:600, marginTop:3 }}>{s.v}</div>
                  </div>
                ))}
              </div>
              <div style={{ fontSize:12, color:"#cbd5e1", lineHeight:1.8 }}>{tp.why}</div>
            </div>
          )}

          {tp?.direction==="SKIP" && (
            <Card style={{ textAlign:"center", padding:24 }}>
              <div style={{ fontSize:24, marginBottom:8 }}>🚫</div>
              <div style={{ fontSize:13, color:"#94a3b8", fontWeight:700 }}>NO TRADE TODAY</div>
              <div style={{ fontSize:11, color:"#64748b", marginTop:8, lineHeight:1.7 }}>{tp.why}</div>
            </Card>
          )}

          {brief?.alsoWatch?.length>0 && (
            <Card>
              <div style={{ fontSize:9, letterSpacing:2, color:"#64748b", marginBottom:12, fontWeight:700 }}>👁 ALSO WATCHING</div>
              {brief.alsoWatch.map((w,i)=>(
                <div key={i} style={{ display:"flex", gap:12, marginBottom:10 }}>
                  <span style={{ fontSize:12, fontWeight:800, color:"#818cf8", minWidth:54, flexShrink:0 }}>{w.symbol}</span>
                  <span style={{ fontSize:11, color:"#94a3b8", lineHeight:1.7 }}>{w.note}</span>
                </div>
              ))}
            </Card>
          )}

          {brief?.rexNote && (
            <Card style={{ background:"#1c1a0f", border:"1px solid #fbbf2440" }}>
              <div style={{ fontSize:9, letterSpacing:2, color:"#fbbf24", marginBottom:8, fontWeight:700 }}>⚖️ REX SAYS</div>
              <div style={{ fontSize:12, color:"#b45309", lineHeight:1.8 }}>{brief.rexNote}</div>
            </Card>
          )}

          {brief?.avoid?.length>0 && (
            <Card style={{ background:"#1a1215", border:"1px solid #ef444430" }}>
              <div style={{ fontSize:9, letterSpacing:2, color:"#ef4444", marginBottom:8, fontWeight:700 }}>🚫 AVOID TODAY</div>
              {brief.avoid.map((a,i)=><div key={i} style={{ fontSize:11, color:"#9f1239", marginBottom:6, lineHeight:1.6 }}>• {a}</div>)}
            </Card>
          )}
        </div>
      )}

      {/* ── NEWS ── */}
      {complete && tab==="news" && (
        <div style={{ animation:"fadeUp .3s ease" }}>
          <div style={{ fontSize:9, letterSpacing:2, color:"#64748b", marginBottom:12, fontWeight:700 }}>MORGAN'S DESK · TAP TO EXPAND</div>
          {news.length===0
            ? <Card><div style={{ color:"#64748b", fontSize:11, textAlign:"center", padding:20 }}>No news — run a briefing</div></Card>
            : news.map((item,i)=>(
              <Expand key={i} borderColor={impCol(item.impact)+"50"} summary={
                <div>
                  <div style={{ marginBottom:6 }}>
                    <Bdg text={`${item.impact||"?"} IMPACT`} color={impCol(item.impact)}/>
                    <Bdg text={item.bias} color={biasCol(item.bias)}/>
                    {(item.affects||[]).slice(0,4).map(a=><Bdg key={a} text={a} color="#6366f1"/>)}
                  </div>
                  <div style={{ fontSize:12, color:"#e2e8f0", lineHeight:1.6, fontWeight:600, paddingRight:20 }}>{item.headline}</div>
                </div>
              }>
                <div style={{ fontSize:11, color:"#94a3b8", lineHeight:1.8, marginBottom:10 }}>{item.detail}</div>
                {item.tradeAngle && (
                  <div style={{ background:biasCol(item.bias)+"12", border:`1px solid ${biasCol(item.bias)}30`, borderRadius:8, padding:"8px 12px" }}>
                    <div style={{ fontSize:9, color:biasCol(item.bias), letterSpacing:1, marginBottom:4, fontWeight:700 }}>📐 TRADE ANGLE</div>
                    <div style={{ fontSize:11, color:biasCol(item.bias) }}>{item.tradeAngle}</div>
                  </div>
                )}
              </Expand>
            ))
          }
        </div>
      )}

      {/* ── SIGNALS ── */}
      {complete && tab==="signals" && (
        <div style={{ animation:"fadeUp .3s ease" }}>
          <div style={{ fontSize:9, letterSpacing:2, color:"#64748b", marginBottom:12, fontWeight:700 }}>ATLAS SCANNER · SORTED BY CONVICTION · TAP TO EXPAND</div>
          {sigs.length===0
            ? <Card><div style={{ color:"#64748b", fontSize:11, textAlign:"center", padding:20 }}>No signals — run a briefing</div></Card>
            : [...sigs].sort((a,b)=>(b.conviction||0)-(a.conviction||0)).map((s,i)=>(
              <Expand key={i} borderColor={sigCol(s.signal)+"40"} summary={
                <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                  <span style={{ fontSize:18 }}>{s.emoji||"📊"}</span>
                  <div style={{ flex:1 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4, flexWrap:"wrap" }}>
                      <span style={{ fontSize:13, fontWeight:800, color:"#f1f5f9" }}>{s.symbol}</span>
                      {prices[s.symbol] && <span style={{ fontSize:10, color:"#22d3ee", fontWeight:700 }}>${prices[s.symbol].close.toFixed(2)}</span>}
                      <Bdg text={s.signal} color={sigCol(s.signal)}/>
                      {s.timeframe && <Bdg text={s.timeframe} color="#6366f1"/>}
                    </div>
                    <div style={{ fontSize:10, color:"#64748b", paddingRight:40 }}>{s.catalyst}</div>
                  </div>
                  <div style={{ textAlign:"right", flexShrink:0 }}>
                    <div style={{ fontSize:18, fontWeight:900, color:sigCol(s.signal) }}>{s.conviction}%</div>
                    <div style={{ fontSize:8, color:"#475569" }}>conviction</div>
                  </div>
                </div>
              }>
                {s.play && s.play!=="SKIP" && (
                  <div style={{ background:sigCol(s.signal)+"12", border:`1px solid ${sigCol(s.signal)}30`, borderRadius:8, padding:"10px 12px", marginBottom:10 }}>
                    <div style={{ fontSize:9, color:sigCol(s.signal), letterSpacing:1, marginBottom:4, fontWeight:700 }}>🎯 THE PLAY</div>
                    <div style={{ fontSize:12, color:sigCol(s.signal), fontWeight:700 }}>{s.play}</div>
                  </div>
                )}
                <div style={{ fontSize:11, color:"#94a3b8", lineHeight:1.8 }}>{s.reasoning}</div>
              </Expand>
            ))
          }
        </div>
      )}

      {/* ── RESEARCH ── */}
      {complete && tab==="research" && (
        <div style={{ animation:"fadeUp .3s ease" }}>
          <div style={{ fontSize:9, letterSpacing:2, color:"#64748b", marginBottom:12, fontWeight:700 }}>NOVA RESEARCH · NEW OPPORTUNITIES OUTSIDE YOUR WATCHLIST</div>
          {research.length===0
            ? <Card><div style={{ color:"#64748b", fontSize:11, textAlign:"center", padding:20 }}>No research — run a briefing</div></Card>
            : research.map((r,i)=>(
              <Expand key={i} borderColor="#7c3aed50" summary={
                <div>
                  <div style={{ marginBottom:6 }}>
                    <span style={{ fontSize:13, fontWeight:800, color:"#c084fc", marginRight:8 }}>{r.symbol}</span>
                    <Bdg text={r.sector} color="#7c3aed"/>
                    <Bdg text={`${r.potential} POTENTIAL`} color={r.potential==="HIGH"?"#10b981":"#f59e0b"}/>
                    {r.timeframe && <Bdg text={r.timeframe} color="#6366f1"/>}
                  </div>
                  <div style={{ fontSize:11, color:"#e2e8f0", lineHeight:1.6, paddingRight:20 }}>{r.thesis}</div>
                </div>
              }>
                <div style={{ fontSize:11, color:"#94a3b8", lineHeight:1.8, marginBottom:10 }}>{r.detail}</div>
                <div style={{ display:"flex", gap:8 }}>
                  {[{l:"ENTRY",v:r.entry},{l:"TARGET",v:r.target},{l:"RISK",v:r.risk}].filter(s=>s.v).map(s=>(
                    <div key={s.l} style={{ flex:1, background:"#0f1117", borderRadius:8, padding:"8px 6px", textAlign:"center" }}>
                      <div style={{ fontSize:8, color:"#64748b", letterSpacing:1 }}>{s.l}</div>
                      <div style={{ fontSize:11, color:"#e2e8f0", fontWeight:600, marginTop:3 }}>{s.v}</div>
                    </div>
                  ))}
                </div>
              </Expand>
            ))
          }
        </div>
      )}

      {/* ── CHAT ── */}
      {complete && tab==="chat" && (
        <div style={{ animation:"fadeUp .3s ease" }}>
          <TeamChat prices={prices} brief={brief} sigs={sigs} news={news} />
        </div>
      )}

      {/* ── WATCHLIST ── */}
      {tab==="watchlist" && (
        <div style={{ animation:"fadeUp .3s ease" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
            <div style={{ fontSize:9, letterSpacing:2, color:"#64748b", fontWeight:700 }}>WATCHLIST ({wl.length} STOCKS)</div>
            <button onClick={()=>setShowAdd(o=>!o)} style={{ background:"#1e2538", border:"1px solid #3b4568", borderRadius:6, padding:"5px 14px", color:"#93c5fd", fontSize:9, fontFamily:"monospace", cursor:"pointer" }}>+ ADD</button>
          </div>

          {showAdd && (
            <Card style={{ border:"1px solid #3b82f640", marginBottom:14 }}>
              <div style={{ fontSize:9, letterSpacing:2, color:"#64748b", marginBottom:12, fontWeight:700 }}>ADD STOCK</div>
              <input value={addSym} onChange={e=>setAddSym(e.target.value.toUpperCase())} placeholder="TICKER SYMBOL" style={inputStyle}/>
              <input value={addName} onChange={e=>setAddName(e.target.value)} placeholder="Company name (optional)" style={inputStyle}/>
              <button onClick={addStock} style={{ width:"100%", padding:"10px 0", background:"#1e2538", border:"1px solid #3b82f640", borderRadius:8, color:"#93c5fd", fontSize:11, fontFamily:"monospace", cursor:"pointer" }}>ADD TO TITAN</button>
            </Card>
          )}

          {wl.map(t=>(
            <div key={t.symbol} style={{ display:"flex", alignItems:"center", gap:12, background:"#161b27", border:"1px solid #1e293b", borderRadius:10, padding:"12px 14px", marginBottom:8 }}>
              <span style={{ fontSize:18 }}>{t.emoji}</span>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:13, fontWeight:800, color:"#e2e8f0" }}>{t.symbol}</div>
                <div style={{ fontSize:9, color:"#64748b", marginTop:2 }}>{t.name} · {t.sector}</div>
              </div>
              {prices[t.symbol] && <div style={{ fontSize:12, fontWeight:700, color:"#22d3ee" }}>${prices[t.symbol].close.toFixed(2)}</div>}
              {!DEFAULT_WATCHLIST.find(d=>d.symbol===t.symbol) && (
                <button onClick={()=>removeStock(t.symbol)} style={{ background:"#ef444415", border:"1px solid #ef444440", borderRadius:6, padding:"4px 10px", color:"#ef4444", fontSize:9, fontFamily:"monospace", cursor:"pointer" }}>REMOVE</button>
              )}
            </div>
          ))}
        </div>
      )}

      <div style={{ textAlign:"center", marginTop:32, fontSize:8, color:"#1e293b", letterSpacing:2 }}>TITAN OS · NOT FINANCIAL ADVICE · EDUCATIONAL ONLY</div>
    </div>
  );
}
