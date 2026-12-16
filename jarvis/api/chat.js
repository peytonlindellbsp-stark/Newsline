export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).end();

  try {
    const body = req.body;

    // Prices request — fetch from Polygon
    if (body.type === 'prices') {
      const symbols = body.symbols || [];
      const polygonKey = process.env.POLYGON_API_KEY;
      const prices = {};

      await Promise.all(symbols.map(async (sym) => {
        try {
          const r = await fetch(
            `https://api.polygon.io/v2/aggs/ticker/${sym}/prev?adjusted=true&apiKey=${polygonKey}`
          );
          const d = await r.json();
          if (d.results?.[0]) {
            prices[sym] = {
              close: d.results[0].c,
              open:  d.results[0].o,
              high:  d.results[0].h,
              low:   d.results[0].l,
              vol:   d.results[0].v,
            };
          }
        } catch {}
      }));

      return res.status(200).json({ prices });
    }

    // Claude API call: model is set here so the front-end can't use a retired one
    const payload = {
      ...body,
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
      max_tokens: Math.min(body.max_tokens || 1000, 2000),
    };

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    return res.status(200).json(data);

  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
