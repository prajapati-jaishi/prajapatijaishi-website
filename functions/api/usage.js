// POST /api/usage {app} -> counts one use of an app for today
export async function onRequestPost({ request, env }) {
  let app = '';
  try { app = String((await request.json()).app || ''); } catch {}
  if (!/^[a-z0-9-]{2,40}$/.test(app)) return new Response('Bad app', { status: 400 });
  await env.DB.prepare(
    "INSERT INTO app_usage (app, day, hits) VALUES (?, date('now'), 1) " +
    'ON CONFLICT(app, day) DO UPDATE SET hits = hits + 1'
  ).bind(app).run();
  return new Response(null, { status: 204 });
}
