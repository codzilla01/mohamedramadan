// Vercel Serverless Function: Commits js/content-overrides.json to GitHub
// Required Env Vars on Vercel:
// - GITHUB_TOKEN (Personal Access Token with repo write access)
// - GITHUB_OWNER (GitHub username or org)
// - GITHUB_REPO  (Repository name)
// - GITHUB_BRANCH (optional, defaults to 'main')
// - ADMIN_SECRET (optional password to protect publishing)

import { verifySession } from './auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH = 'main', ADMIN_SECRET, ADMIN_TOTP_SECRET } = process.env;

  if (!GITHUB_TOKEN || !GITHUB_OWNER || !GITHUB_REPO) {
    return res.status(501).json({
      error: 'GitHub publishing is not configured on Vercel. Set GITHUB_TOKEN, GITHUB_OWNER, and GITHUB_REPO.'
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const authSecret = ADMIN_SECRET || ADMIN_TOTP_SECRET;
    if (authSecret && !verifySession(body.token, authSecret)) {
      return res.status(401).json({ error: 'انتهت الجلسة أو لم يتم التحقق الثنائي' });
    }

    const contentObj = body.content;
    if (!contentObj || typeof contentObj !== 'object') {
      return res.status(400).json({ error: 'Invalid content payload' });
    }

    const filePath = 'js/content-overrides.json';
    const apiUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${filePath}`;
    const headers = {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'mohamed-ramadan-law-admin'
    };

    // Get current file SHA
    const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(GITHUB_BRANCH)}`, { headers });
    let sha;
    if (getRes.ok) {
      const existing = await getRes.json();
      sha = existing.sha;
    }

    const encodedContent = Buffer.from(JSON.stringify(contentObj, null, 2) + '\n', 'utf8').toString('base64');

    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'chore(content): update site content from admin dashboard',
        content: encodedContent,
        branch: GITHUB_BRANCH,
        ...(sha ? { sha } : {})
      })
    });

    if (!putRes.ok) {
      const errData = await putRes.json().catch(() => ({}));
      return res.status(putRes.status).json({ error: errData.message || 'GitHub API error' });
    }

    return res.status(200).json({ ok: true, message: 'تم النشر إلى GitHub وسيتم تحديث الموقع على Vercel تلقائياً خلال ثوانٍ.' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}
