import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker, { stripThinking, extractText, cleanMessages, MODELS } from '../src/index.js';

const ORIGIN = 'https://prajapatijaishi.com.np';
function req(path, body, origin = ORIGIN, method = 'POST') {
  return new Request('https://prazbot.example.workers.dev' + path, {
    method, headers: { 'Content-Type': 'application/json', Origin: origin, 'CF-Connecting-IP': '1.2.3.4' },
    body: body ? JSON.stringify(body) : undefined
  });
}
function env(over = {}) {
  const calls = [];
  return {
    calls,
    AI: { run: async (model, input) => {
      calls.push({ model, input });
      if (over.fail?.includes(model)) throw new Error('4006: you have used up your daily free allocation of 10,000 neurons');
      if (model.includes('gpt-oss')) return { output: [{ type: 'reasoning', content: [{ text: 'hmm' }] }, { type: 'message', content: [{ type: 'output_text', text: 'oss says hi' }] }] };
      if (model.includes('qwen3.8')) return { response: '<think>long thoughts</think>\n\nqwen answer' };
      return { response: 'answer from ' + model + ' last=' + input.messages.at(-1).content + ' n=' + input.messages.length };
    } },
    ...over.env
  };
}
const msgs = [{ role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Hello' }, { role: 'user', content: 'What is NEPSE?' }];

test('helpers', () => {
  assert.equal(stripThinking('<think>x</think> yes'), 'yes');
  assert.equal(stripThinking('reasoning...</think>final'), 'final');
  assert.equal(extractText({ choices: [{ message: { content: 'c' } }] }), 'c');
  assert.equal(cleanMessages([{ role: 'system', content: 'evil' }, { role: 'user', content: 'q' }]).length, 1);
  assert.equal(cleanMessages([{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a' }]), null);
  assert.ok(MODELS.filter(m => m.provider === 'cf').length >= 10);
});

test('models list hides providers without keys', async () => {
  let r = await (await worker.fetch(req('/models', null, ORIGIN, 'GET'), env())).json();
  assert.equal(r.models.length, 12);
  r = await (await worker.fetch(req('/models', null, ORIGIN, 'GET'), env({ env: { GROQ_API_KEY: 'x', GEMINI_API_KEY: 'y', OPENROUTER_API_KEY: 'z' } }))).json();
  assert.equal(r.models.length, 18);
});

test('compare mode runs models in parallel and keeps context', async () => {
  const e = env();
  const res = await worker.fetch(req('/chat', { messages: msgs, models: ['llama-3.3-70b', 'gpt-oss-120b', 'qwen3.8', 'nope'] }), e);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  const { results } = await res.json();
  assert.equal(results.length, 3);
  assert.match(results[0].text, /last=What is NEPSE\? n=4/);
  assert.equal(results[1].text, 'oss says hi');
  assert.equal(results[2].text, 'qwen answer');
  assert.ok(e.calls.find(c => c.model.includes('gpt-oss')).input.input);
});

test('auto mode falls back with the same conversation', async () => {
  const fetchCalls = [];
  globalThis.fetch = async (url, init) => {
    const b = JSON.parse(init.body); fetchCalls.push({ url, b });
    if (url.includes('groq')) return new Response(JSON.stringify({ error: { message: 'Rate limit reached' } }), { status: 429 });
    return new Response(JSON.stringify({ choices: [{ message: { content: 'gemini answer, saw ' + b.messages.length + ' msgs' } }] }), { status: 200 });
  };
  const e = env({ fail: ['@cf/meta/llama-3.3-70b-instruct-fp8-fast'], env: { GROQ_API_KEY: 'x', GEMINI_API_KEY: 'y' } });
  const { results } = await (await worker.fetch(req('/chat', { messages: msgs, models: ['llama-3.3-70b'], auto: true }), e)).json();
  assert.equal(results[0].ok, true);
  assert.equal(results[0].id, 'gemini-flash');
  assert.equal(results[0].text, 'gemini answer, saw 4 msgs');
  assert.deepEqual(results[0].tried.map(t => t.id), ['llama-3.3-70b', 'groq-llama-70b']);
  assert.equal(fetchCalls.find(c => c.url.includes('groq')).b.model, 'llama-3.3-70b-versatile');
});

test('merge', async () => {
  const e = env();
  e.AI.run = async () => ({ response: 'Merged answer.\n\nBEST: 2' });
  const r = await (await worker.fetch(req('/merge', { question: 'q', answers: [{ id: 'llama-3.2-3b', text: 'a' }, { id: 'mistral-small', text: 'b' }] }), e)).json();
  assert.equal(r.text, 'Merged answer.');
  assert.equal(r.best, 'mistral-small');
});

test('rate limit, origin and validation', async () => {
  let n = 0;
  const e = env({ env: { PER_VISITOR: { limit: async () => ({ success: ++n <= 2 }) } } });
  let res = await worker.fetch(req('/chat', { messages: msgs, models: ['llama-3.2-3b', 'gemma-4', 'granite-4'] }), e);
  assert.equal(res.status, 429);
  res = await worker.fetch(req('/chat', { messages: msgs, models: ['llama-3.2-3b'] }, 'https://evil.example'), env());
  assert.equal(res.status, 403);
  res = await worker.fetch(req('/chat', { messages: [], models: ['llama-3.2-3b'] }), env());
  assert.equal(res.status, 400);
  res = await worker.fetch(req('/chat', null, ORIGIN, 'OPTIONS'), env());
  assert.equal(res.status, 204);
});

test('image and voice', async () => {
  const e = env();
  e.AI.run = async (model, input) => {
    if (model.includes('flux')) throw new Error('boom');
    if (model.includes('aura')) { assert.equal(input.speaker, 'orion'); return new Response(new Uint8Array([0x49, 0x44, 0x33])).body; }
    return new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47])).body;
  };
  let res = await worker.fetch(req('/image', { prompt: 'Himalaya at sunrise', model: 'flux-schnell' }), e);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Content-Type'), 'image/png');
  assert.equal(res.headers.get('X-Model'), 'sdxl-lightning');
  res = await worker.fetch(req('/speak', { text: '**Hello** world', voice: 'orion' }), e);
  assert.equal(res.headers.get('Content-Type'), 'audio/mpeg');
  assert.equal((await res.arrayBuffer()).byteLength, 3);
  const m = await (await worker.fetch(req('/models', null, ORIGIN, 'GET'), env())).json();
  assert.equal(m.images.length, 2);
});

test('serves the page from the repo with same-origin API', async () => {
  globalThis.fetch = async url => new Response(url.endsWith('.css') ? 'body{}' : '<link href="../../css/site.css"><script src="config.js"></script><a href="../../index.html#apps">x</a>');
  let res = await worker.fetch(req('/', null, '', 'GET'), env());
  const html = await res.text();
  assert.match(html, /window.PRAZBOT_API = location.origin/);
  assert.match(html, /href="\/site.css"/);
  assert.match(html, /prajapatijaishi.com.np\/index.html#apps/);
  res = await worker.fetch(req('/site.css', null, '', 'GET'), env());
  assert.equal(res.headers.get('Content-Type'), 'text/css; charset=utf-8');
  res = await worker.fetch(req('/chat', { messages: [{ role: 'user', content: 'hi' }], models: ['granite-4'] }, 'https://prazbot.prajapatijaishi.workers.dev'), env());
  assert.equal(res.status, 200);
});

test('allows the site over http while HTTPS is pending', async () => {
  const res = await worker.fetch(req('/chat', { messages: [{ role: 'user', content: 'hi' }], models: ['granite-4'] }, 'http://prajapatijaishi.com.np'), env());
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'http://prajapatijaishi.com.np');
});
