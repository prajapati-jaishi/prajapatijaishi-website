// PrazBot API for prajapatijaishi.com.np/apps/prazbot
// Runs on Cloudflare Workers. Workers AI (env.AI binding) needs no API key; optional
// Groq / Gemini / OpenRouter keys live only as Worker secrets, never in the site.
// Stateless, no database.

// provider: 'cf' = Workers AI binding (no key). Others need a secret set on the Worker,
// and are only offered when that secret exists. Each provider has its own free quota,
// so Auto mode can hop to another provider when one runs out.
export const MODELS = [
  { id: 'llama-3.3-70b', provider: 'cf', model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', name: 'Llama 3.3 70B', maker: 'Meta', note: 'Strong all-rounder' },
  { id: 'llama-4-scout', provider: 'cf', model: '@cf/meta/llama-4-scout-17b-16e-instruct', name: 'Llama 4 Scout', maker: 'Meta', note: 'Newest Llama' },
  { id: 'llama-3.2-3b', provider: 'cf', model: '@cf/meta/llama-3.2-3b-instruct', name: 'Llama 3.2 3B', maker: 'Meta', note: 'Fastest' },
  { id: 'gpt-oss-120b', provider: 'cf', model: '@cf/openai/gpt-oss-120b', name: 'GPT-OSS 120B', maker: 'OpenAI', note: 'Open-weight GPT', api: 'responses' },
  { id: 'gpt-oss-20b', provider: 'cf', model: '@cf/openai/gpt-oss-20b', name: 'GPT-OSS 20B', maker: 'OpenAI', note: 'Quick GPT', api: 'responses' },
  { id: 'mistral-small', provider: 'cf', model: '@cf/mistralai/mistral-small-3.1-24b-instruct', name: 'Mistral Small 3.1', maker: 'Mistral AI', note: 'Clear writer' },
  { id: 'gemma-4', provider: 'cf', model: '@cf/google/gemma-4-26b-a4b-it', name: 'Gemma 4 26B', maker: 'Google', note: 'Many languages' },
  { id: 'qwen3.8', provider: 'cf', model: '@cf/qwen/qwen3.8-27b', name: 'Qwen3.8 27B', maker: 'Alibaba', note: 'Reasoning' },
  { id: 'qwen-coder', provider: 'cf', model: '@cf/qwen/qwen2.5-coder-32b-instruct', name: 'Qwen2.5 Coder', maker: 'Alibaba', note: 'Code' },
  { id: 'glm-4.7-flash', provider: 'cf', model: '@cf/zai-org/glm-4.7-flash', name: 'GLM 4.7 Flash', maker: 'Zhipu', note: 'Fast and smart' },
  { id: 'sea-lion', provider: 'cf', model: '@cf/aisingapore/gemma-sea-lion-v4-27b-it', name: 'SEA-LION v4 27B', maker: 'AI Singapore', note: 'Asian languages' },
  { id: 'granite-4', provider: 'cf', model: '@cf/ibm-granite/granite-4.0-h-micro', name: 'Granite 4.0 Micro', maker: 'IBM', note: 'Small and tidy' },
  { id: 'groq-llama-70b', provider: 'groq', model: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B (Groq)', maker: 'Meta on Groq', note: 'Very fast' },
  { id: 'groq-gpt-oss', provider: 'groq', model: 'openai/gpt-oss-120b', name: 'GPT-OSS 120B (Groq)', maker: 'OpenAI on Groq', note: 'Very fast' },
  { id: 'groq-llama-8b', provider: 'groq', model: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B (Groq)', maker: 'Meta on Groq', note: 'Instant' },
  { id: 'gemini-flash', provider: 'gemini', model: 'gemini-flash-latest', name: 'Gemini Flash', maker: 'Google', note: 'Google\'s fast model' },
  { id: 'gemini-flash-lite', provider: 'gemini', model: 'gemini-flash-lite-latest', name: 'Gemini Flash-Lite', maker: 'Google', note: 'Lightest Gemini' },
  { id: 'openrouter-free', provider: 'openrouter', model: 'openrouter/free', name: 'OpenRouter Free', maker: 'OpenRouter', note: 'Picks a free model' }
];

const PROVIDERS = {
  groq: { url: 'https://api.groq.com/openai/v1/chat/completions', secret: 'GROQ_API_KEY' },
  gemini: { url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', secret: 'GEMINI_API_KEY' },
  openrouter: { url: 'https://openrouter.ai/api/v1/chat/completions', secret: 'OPENROUTER_API_KEY',
    headers: { 'HTTP-Referer': 'https://prajapatijaishi.com.np', 'X-Title': 'PrazBot' } }
};

// Auto mode tries the chosen model first, then these, spreading across providers
// so that one provider's empty quota doesn't stop the chat.
// Fastest first (timed live 2026-12-17), alternating providers where keys exist.
export const FALLBACK = ['llama-3.3-70b', 'groq-llama-70b', 'gpt-oss-20b', 'gemini-flash', 'sea-lion', 'openrouter-free',
  'mistral-small', 'groq-gpt-oss', 'qwen3.8', 'gemini-flash-lite', 'llama-3.2-3b', 'groq-llama-8b', 'llama-4-scout'];

export function available(env) {
  return MODELS.filter(m => m.provider === 'cf' ? !!env.AI : !!env[PROVIDERS[m.provider].secret]);
}

// Models that just ran out of quota are skipped for a while (per Worker instance, no storage).
const cooling = new Map();
const COOL_MS = 10 * 60 * 1000;
function isCooling(m) { const t = cooling.get(m.provider === 'cf' ? 'cf' : m.id); return t && t > Date.now(); }

const BY_ID = Object.fromEntries(MODELS.map(m => [m.id, m]));
export const JUDGE = 'llama-3.3-70b';

// Image and voice models (Workers AI, free daily allowance, no key).
export const IMAGE_MODELS = [
  { id: 'flux-schnell', model: '@cf/black-forest-labs/flux-1-schnell', name: 'FLUX.1 schnell', maker: 'Black Forest Labs', input: p => ({ prompt: p, steps: 6 }) },
  { id: 'sdxl-lightning', model: '@cf/bytedance/stable-diffusion-xl-lightning', name: 'SDXL Lightning', maker: 'ByteDance', input: p => ({ prompt: p }) }
];
export const VOICES = ['luna', 'athena', 'hera', 'orion', 'apollo', 'hermes'];
const TTS_MODEL = '@cf/deepgram/aura-2-en';

async function toBytes(r) {
  if (r instanceof ReadableStream) return new Uint8Array(await new Response(r).arrayBuffer());
  if (r instanceof ArrayBuffer) return new Uint8Array(r);
  if (r instanceof Uint8Array) return r;
  const b64 = r?.image || r?.audio;
  if (typeof b64 === 'string') return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  if (r instanceof Response) return new Uint8Array(await r.arrayBuffer());
  throw new Error('Unknown media output');
}
function sniffType(bytes, fallback) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return 'image/png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg';
  return fallback;
}

export const LIMITS = {
  maxModels: 18,        // models in one request
  maxMessages: 12,      // conversation turns kept
  maxChars: 4000,       // per message
  maxTokens: 900,       // per answer
  timeoutMs: 45000
};

const ALLOWED_ORIGINS = [
  'https://prajapatijaishi.com.np',
  'https://www.prajapatijaishi.com.np',
  'https://prajapati-jaishi.github.io',
  'https://prazbot.prajapatijaishi.workers.dev',
  // Until GitHub Pages issues the HTTPS certificate the site is also served over http.
  'http://prajapatijaishi.com.np',
  'http://www.prajapatijaishi.com.np'
];

// The Worker also serves the PrazBot page itself (copied from the public repo), so it
// can be opened at the Worker's own address while the main domain is unavailable.
const RAW = 'https://raw.githubusercontent.com/prajapati-jaishi/prajapatijaishi-website/main/';
export async function servePage(path) {
  const css = path === '/site.css';
  const res = await fetch(RAW + (css ? 'css/site.css' : 'apps/prazbot/index.html'), { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!res.ok) return new Response('PrazBot is temporarily unavailable.', { status: 502 });
  let body = await res.text();
  if (!css) body = body
    .replace('<script src="config.js"></script>', '<script>window.PRAZBOT_API = location.origin;</script>')
    .replace('href="../../css/site.css"', 'href="/site.css"')
    .replaceAll('href="../../index.html', 'href="https://prajapatijaishi.com.np/index.html');
  return new Response(body, { headers: { 'Content-Type': css ? 'text/css; charset=utf-8' : 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
}

function cors(origin) {
  const ok = ALLOWED_ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '');
  return {
    'Access-Control-Allow-Origin': ok ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors(origin) }
  });
}

// Remove hidden "thinking" that reasoning models put before the answer.
export function stripThinking(text) {
  let t = String(text ?? '');
  t = t.replace(/<think>[\s\S]*?<\/think>/gi, '');
  const close = t.toLowerCase().lastIndexOf('</think>');
  if (close !== -1) t = t.slice(close + 8);
  return t.trim();
}

// Workers AI models answer in a few shapes; pull the text out of any of them.
export function extractText(r) {
  if (r == null) return '';
  if (typeof r === 'string') return r;
  if (typeof r.response === 'string') return r.response;
  if (r.response && typeof r.response === 'object') return JSON.stringify(r.response);
  const c = r.choices?.[0]?.message?.content;
  if (typeof c === 'string') return c;
  if (typeof r.output_text === 'string') return r.output_text;
  if (Array.isArray(r.output)) {
    const parts = [];
    for (const item of r.output) {
      if (item?.type && item.type !== 'message') continue;
      for (const c2 of item?.content || []) if (typeof c2?.text === 'string') parts.push(c2.text);
    }
    if (parts.length) return parts.join('\n');
  }
  return '';
}

export function cleanMessages(raw) {
  if (!Array.isArray(raw)) return null;
  const msgs = raw
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-LIMITS.maxMessages)
    .map(m => ({ role: m.role, content: m.content.slice(0, LIMITS.maxChars) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return null;
  return msgs;
}

const SYSTEM = 'You are PrazBot, a friendly AI assistant on Prajapati Jaishi\'s personal website (prajapatijaishi.com.np). Answer clearly and concisely. Use Markdown for lists, tables and code. If you are not sure, say so.';

async function callModel(env, m, all) {
  if (m.provider === 'cf') {
    const input = m.api === 'responses'
      ? { input: all, max_output_tokens: LIMITS.maxTokens, reasoning: { effort: 'low' } }
      : { messages: all, max_tokens: LIMITS.maxTokens };
    return env.AI.run(m.model, input);
  }
  const p = PROVIDERS[m.provider];
  const res = await fetch(p.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + env[p.secret], ...(p.headers || {}) },
    body: JSON.stringify({ model: m.model, messages: all, max_tokens: LIMITS.maxTokens })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`${m.provider} ${res.status} ${JSON.stringify(data).slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function runModel(env, m, messages, system = SYSTEM) {
  const all = [{ role: 'system', content: system }, ...messages];
  const started = Date.now();
  let timer;
  try {
    const r = await Promise.race([
      callModel(env, m, all),
      new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('Timed out')), LIMITS.timeoutMs); })
    ]);
    const text = stripThinking(extractText(r));
    if (!text) throw new Error('Empty answer');
    return { id: m.id, ok: true, text, ms: Date.now() - started };
  } catch (e) {
    const msg = String(e?.message || e);
    const quota = e?.status === 429 || /4006|daily free allocation|neurons|quota|rate limit|RESOURCE_EXHAUSTED/i.test(msg);
    if (quota) cooling.set(m.provider === 'cf' ? 'cf' : m.id, Date.now() + COOL_MS);
    console.log('model failed', m.id, msg.slice(0, 300));
    return { id: m.id, ok: false, quota,
      error: quota ? 'Free allowance for this model is used up for now.' : 'This model could not answer right now.',
      ms: Date.now() - started };
  } finally { clearTimeout(timer); }
}

// Auto mode: try the chosen model, then fall back down the chain until one answers.
// The whole conversation is sent each time, so the next model keeps the context.
export async function runWithFallback(env, firstId, messages, maxTries = 6) {
  const avail = new Set(available(env).map(m => m.id));
  const chain = [...new Set([firstId, ...FALLBACK, ...MODELS.map(m => m.id)])].filter(id => avail.has(id));
  const tried = [];
  for (const id of chain) {
    const m = BY_ID[id];
    if (id !== firstId && isCooling(m)) continue;
    const r = await runModel(env, m, messages);
    if (r.ok) return { ...r, tried };
    tried.push({ id, error: r.error });
    if (tried.length >= maxTries) break;
  }
  return { id: firstId, ok: false, error: 'All free models are busy or out of allowance right now. Please try again later.', tried };
}

async function limited(env, key, cost) {
  // Rate limiting bindings are optional so local tests run without them.
  for (const [binding, k] of [[env.PER_VISITOR, key], [env.SITE_WIDE, 'all']]) {
    if (!binding) continue;
    for (let i = 0; i < cost; i++) {
      const { success } = await binding.limit({ key: k });
      if (!success) return true;
    }
  }
  return false;
}

async function visitorKey(request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('pj-ai:' + ip));
  return [...new Uint8Array(buf)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}

function mergePrompt(question, answers) {
  const list = answers.map((a, i) => `### Answer ${i + 1} (${BY_ID[a.id].name})\n${a.text.slice(0, 3000)}`).join('\n\n');
  return `Several AI models answered the same question. Combine them into one best answer.
Keep what most answers agree on, fix anything that is wrong, and add useful points only one model made.
Do not mention the answers or the models in the merged answer. After the answer, add one final line exactly in this form:
BEST: <number of the single most accurate and helpful answer>

## Question
${question.slice(0, LIMITS.maxChars)}

${list}`;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });

    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/site.css')) return servePage(url.pathname);
    if (request.method === 'GET' && url.pathname === '/models') {
      return json({ models: available(env).map(({ id, name, maker, note, provider }) => ({ id, name, maker, note, provider })),
        images: env.AI ? IMAGE_MODELS.map(({ id, name, maker }) => ({ id, name, maker })) : [], voices: env.AI ? VOICES : [], judge: JUDGE, fallback: FALLBACK, limits: LIMITS }, 200, origin);
    }

    if (request.method !== 'POST' || !['/chat', '/merge', '/image', '/speak'].includes(url.pathname)) {
      return json({ error: 'Not found' }, 404, origin);
    }
    if (origin && !cors(origin)['Access-Control-Allow-Origin'].startsWith(origin)) {
      return json({ error: 'This service only answers the Prajapati Jaishi website.' }, 403, origin);
    }
    if ((request.headers.get('Content-Length') | 0) > 64000) return json({ error: 'Message too long.' }, 413, origin);

    let body;
    try { body = await request.json(); } catch { return json({ error: 'Bad request.' }, 400, origin); }

    const key = await visitorKey(request);

    if (url.pathname === '/chat') {
      const messages = cleanMessages(body.messages);
      if (!messages) return json({ error: 'Send at least one message.' }, 400, origin);
      const avail = new Set(available(env).map(m => m.id));
      const ids = [...new Set(Array.isArray(body.models) ? body.models : [])].filter(id => avail.has(id)).slice(0, LIMITS.maxModels);
      if (!ids.length) return json({ error: 'Pick at least one model.' }, 400, origin);
      if (body.auto === true) {
        if (await limited(env, key, 1)) return json({ error: 'Too many questions in a minute. Wait a moment and try again.' }, 429, origin);
        return json({ results: [await runWithFallback(env, ids[0], messages)] }, 200, origin);
      }
      if (await limited(env, key, ids.length)) return json({ error: 'Too many questions in a minute. Wait a moment and try again.' }, 429, origin);
      const results = await Promise.all(ids.map(id => runModel(env, BY_ID[id], messages)));
      return json({ results }, 200, origin);
    }

    const busy = () => json({ error: 'Too many requests in a minute. Wait a moment and try again.' }, 429, origin);
    const outOf = e => /4006|daily free allocation|neurons/i.test(String(e?.message || e))
      ? 'The free daily AI allowance is used up. Try again tomorrow.' : null;

    if (url.pathname === '/image') {
      const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 1500) : '';
      const m = IMAGE_MODELS.find(x => x.id === body.model) || IMAGE_MODELS[0];
      if (!prompt || !env.AI) return json({ error: 'Describe the picture you want.' }, 400, origin);
      if (await limited(env, key, 4)) return busy();
      for (const im of [m, ...IMAGE_MODELS.filter(x => x !== m)]) {   // fall back to the other image model
        try {
          const bytes = await toBytes(await env.AI.run(im.model, im.input(prompt)));
          return new Response(bytes, { headers: { 'Content-Type': sniffType(bytes, 'image/jpeg'), 'X-Model': im.id, 'Access-Control-Expose-Headers': 'X-Model', 'Cache-Control': 'no-store', ...cors(origin) } });
        } catch (e) {
          console.log('image failed', im.id, String(e?.message || e).slice(0, 300));
          if (outOf(e)) return json({ error: outOf(e) }, 503, origin);
        }
      }
      return json({ error: 'Could not make that picture right now. Try a different description.' }, 502, origin);
    }

    if (url.pathname === '/speak') {
      const text = typeof body.text === 'string' ? body.text.replace(/[#*_`>|]/g, '').trim().slice(0, 1500) : '';
      const voice = VOICES.includes(body.voice) ? body.voice : VOICES[0];
      if (!text || !env.AI) return json({ error: 'Nothing to read aloud.' }, 400, origin);
      if (await limited(env, key, 2)) return busy();
      try {
        const bytes = await toBytes(await env.AI.run(TTS_MODEL, { text, speaker: voice, encoding: 'mp3' }));
        return new Response(bytes, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store', ...cors(origin) } });
      } catch (e) {
        console.log('speak failed', String(e?.message || e).slice(0, 300));
        return json({ error: outOf(e) || 'Voice is not available right now.' }, 502, origin);
      }
    }

    // /merge: combine answers already shown to the visitor into one.
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const answers = (Array.isArray(body.answers) ? body.answers : [])
      .filter(a => a && BY_ID[a.id] && typeof a.text === 'string' && a.text.trim())
      .slice(0, LIMITS.maxModels);
    if (!question || answers.length < 2) return json({ error: 'Need a question and at least two answers to merge.' }, 400, origin);
    if (await limited(env, key, 1)) return json({ error: 'Too many questions in a minute. Wait a moment and try again.' }, 429, origin);
    let r;
    const prompt = [{ role: 'user', content: mergePrompt(question, answers) }];
    const editor = 'You are a careful editor who merges several draft answers into one accurate, well-organised answer.';
    for (const id of [JUDGE, 'groq-llama-70b', 'gemini-flash', 'gpt-oss-120b', 'mistral-small']) {
      if (!BY_ID[id] || !available(env).some(m => m.id === id) || (id !== JUDGE && isCooling(BY_ID[id]))) continue;
      r = await runModel(env, BY_ID[id], prompt, editor);
      if (r.ok) break;
    }
    if (!r?.ok) return json({ error: r?.error || 'Merging is not available right now.' }, 502, origin);
    let text = r.text, best = null;
    const m = text.match(/\n?\s*\**BEST\**:\s*\**\s*(\d+)\**\s*$/i);
    if (m) {
      text = text.slice(0, m.index).trim();
      const n = parseInt(m[1], 10) - 1;
      if (answers[n]) best = answers[n].id;
    }
    return json({ text, best, judge: r.id }, 200, origin);
  }
};
