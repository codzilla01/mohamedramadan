// Vercel Serverless Function for Real Site Analytics
// Supports Vercel KV / Upstash Redis via KV_REST_API_URL & KV_REST_API_TOKEN env vars.
// Falls back to ephemeral in-memory store if KV is not configured.

const memoryStore = {
  totalVisits: 0,
  sections: {},
  daily: {}
};

async function kvRequest(command, ...args) {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;

  const res = await fetch(`${url}/${command}/${args.map(encodeURIComponent).join('/')}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.result;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'POST') {
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const type = body.type;
      const section = body.section ? String(body.section).replace(/[^a-zA-Z0-9_-]/g, '') : '';
      const today = new Date().toISOString().slice(0, 10);

      if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) {
        if (type === 'visit') {
          await kvRequest('incr', 'mr:visits:total');
          await kvRequest('hincrby', 'mr:visits:daily', today, '1');
        } else if (type === 'section' && section) {
          await kvRequest('hincrby', 'mr:sections', section, '1');
        }
      } else {
        if (type === 'visit') {
          memoryStore.totalVisits += 1;
          memoryStore.daily[today] = (memoryStore.daily[today] || 0) + 1;
        } else if (type === 'section' && section) {
          memoryStore.sections[section] = (memoryStore.sections[section] || 0) + 1;
        }
      }
      return res.status(200).json({ ok: true });
    } catch (err) {
      return res.status(400).json({ ok: false, error: 'Invalid payload' });
    }
  }

  if (req.method === 'GET') {
    if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) {
      const [totalRaw, sectionsRaw, dailyRaw] = await Promise.all([
        kvRequest('get', 'mr:visits:total'),
        kvRequest('hgetall', 'mr:sections'),
        kvRequest('hgetall', 'mr:visits:daily')
      ]);

      const toObj = (arr) => {
        const obj = {};
        if (Array.isArray(arr)) {
          for (let i = 0; i < arr.length; i += 2) obj[arr[i]] = Number(arr[i + 1]) || 0;
        } else if (arr && typeof arr === 'object') {
          Object.keys(arr).forEach((k) => { obj[k] = Number(arr[k]) || 0; });
        }
        return obj;
      };

      return res.status(200).json({
        source: 'vercel-kv',
        totalVisits: Number(totalRaw) || 0,
        sections: toObj(sectionsRaw),
        daily: toObj(dailyRaw)
      });
    }

    return res.status(200).json({
      source: 'memory',
      totalVisits: memoryStore.totalVisits,
      sections: memoryStore.sections,
      daily: memoryStore.daily
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
