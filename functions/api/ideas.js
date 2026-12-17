// POST /api/ideas  {idea, name?}  -> saves an app idea
// GET  /api/ideas                  -> total number of ideas (contents stay private)
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export async function onRequestPost({ request, env }) {
  let data;
  try { data = await request.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }
  const idea = String(data.idea || '').trim();
  const name = String(data.name || '').trim().slice(0, 80) || null;
  if (idea.length < 5 || idea.length > 500) return json({ error: 'Idea must be 5 to 500 characters.' }, 400);
  await env.DB.prepare('INSERT INTO app_ideas (idea, name) VALUES (?, ?)').bind(idea, name).run();
  return json({ ok: true }, 201);
}

export async function onRequestGet({ env }) {
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM app_ideas').first();
  return json({ count: row?.n ?? 0 });
}
