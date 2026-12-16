# Newsline

**An AI market brief over live price data.** Newsline pulls prior-session prices for a watchlist, summarizes the main market drivers, scores each symbol, researches new ideas, and finishes with a risk review sized to your account. It all arrives as one dashboard.

**Live demo:** https://titan-os-tau.vercel.app

![Newsline brief](docs/screenshot-brief.png)

---

## What it does

Click **Run briefing** and Newsline runs a five-stage pipeline:

| Stage | What happens |
|---|---|
| **1. Prices** | Fetches prior-session OHLC and volume for every symbol on the watchlist (Polygon.io). |
| **2. News** | Summarizes the main market drivers (earnings, policy, macro, sector catalysts) as 5-6 items, each tagged by impact and bull/bear bias. |
| **3. Signals** | Scores each symbol from strong sell to strong buy with a conviction level, timeframe, catalyst and an illustrative options setup built from the live prices. |
| **4. Research** | Proposes three ideas from outside the watchlist, with entry, target and risk. |
| **5. Risk review** | Combines everything into a daily brief: market mood, a top setup, names to watch and avoid, and position sizing from your account size and risk-per-trade setting. |

After a run you can also ask follow-up questions in the **Ask** tab. The assistant has that day's prices, signals and headlines in context.

## Screenshots

| Brief | Signals | Ask |
|---|---|---|
| ![Brief](docs/screenshot-brief.png) | ![Signals](docs/screenshot-signals.png) | ![Ask](docs/screenshot-ask.png) |

## Architecture

```
Browser (React)
   │
   │  POST /api/chat
   ▼
Vercel serverless function (api/chat.js)
   ├── type: "prices" ──► Polygon.io  (previous-day aggregates)
   └── otherwise ───────► Anthropic Messages API
```

- **Front end:** a single-page React app. The briefing pipeline runs client-side as a sequence of calls, and each stage feeds its output into the next prompt.
- **Back end:** one serverless function that holds the API keys and proxies two things: price lookups and model calls. Keys never reach the browser.
- **Server-side guardrails:** the model name and a token cap are set on the server, so the client cannot choose its own model or run up usage.
- **Persistence:** the watchlist and position-sizing settings are stored in the browser (`localStorage`). There is no database or account system.

## Tech stack

- React (single-page app)
- Vercel (hosting and serverless functions)
- Anthropic API (analysis and the Ask assistant)
- Polygon.io (market prices)

## Run it locally

You will need API keys for Anthropic and Polygon.io, and the [Vercel CLI](https://vercel.com/docs/cli) (the `api/` folder uses Vercel serverless functions).

```bash
git clone <this-repo>
cd <repo>/jarvis        # app folder
npm install

# create a .env file in this folder
ANTHROPIC_API_KEY=your_key
POLYGON_API_KEY=your_key
ANTHROPIC_MODEL=claude-sonnet-5-5   # optional, this is the default

vercel dev
```

## Known limitations

This is a portfolio project, and I want to be upfront about what it is and isn't.

- **The "news" is model-generated analysis, not a live headline feed.** It reasons about likely market drivers from the date and live prices. It is not scraping or streaming real articles. A production version would add a real news source (for example, a news API) and have the model summarize and rank those items instead.
- **Prices are the prior session's close**, not real-time quotes.
- **Option strikes, expiries and premiums are illustrative estimates.** There is no options-chain data behind them, and the app labels them that way.
- **Conviction scores are model confidence, not backtested probabilities.** There is no performance tracking yet.
- **Educational analysis only. Not financial advice.**

## Roadmap

- Replace model-generated news with a real news API, with source links on every item
- Pull actual options chains so strikes and premiums are real
- Log each briefing and track how signals played out afterward
- Cache results so viewers do not trigger a full run on every visit

## Why I built it

I trade futures and options and wanted a single place to see prices, catalysts and risk-sized setups together. I built it to practice structuring a multi-step LLM pipeline where each stage's output feeds the next, and to keep the API keys and model choice safely on the server.

---

*Built by Peyton.*
