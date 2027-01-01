import test from 'node:test';
import assert from 'node:assert/strict';
import {run, checkArticle, easternDate} from '../src/index.js';

function kv(entries = {}) {
  const m = new Map(Object.entries(entries));
  return {
    m,
    async list({prefix}) { return {keys: [...m.keys()].filter(k => k.startsWith(prefix)).sort().map(name => ({name}))}; },
    async get(k) { return m.has(k) ? m.get(k) : null; },
    async put(k, v) { m.set(k, v); },
    async delete(k) { m.delete(k); },
  };
}
const good = {slug: 'run-gemma-offline', title: 'Run Gemma offline', category: 'AI', text: 'Type ollama run gemma3.', comment: 'Works on Mac too.'};
const env = (inbox, extra = {}) => ({INBOX: inbox, GITHUB_KEY: 'k', REPO: 'o/r', WORKFLOW: 'techtalk-publish.yml', BRANCH: 'main', ...extra});
const now = new Date('2026-12-30T20:01:00Z');

test('does nothing without the key', async () => {
  const inbox = kv({'article:run-gemma-offline': JSON.stringify(good)});
  assert.deepEqual(await run(env(inbox, {GITHUB_KEY: ''}), now, () => assert.fail()), {skipped: 'no GITHUB_KEY secret yet'});
  assert.ok(inbox.m.has('article:run-gemma-offline'));
});

test('hands the article to the workflow and empties the inbox', async () => {
  const inbox = kv({'article:run-gemma-offline': JSON.stringify(good)});
  let call;
  const r = await run(env(inbox), now, async (url, init) => { call = {url, init}; return new Response(null, {status: 204}); });
  assert.deepEqual(r, {sent: 'run-gemma-offline', branch: 'main'});
  assert.equal(call.url, 'https://api.github.com/repos/o/r/actions/workflows/techtalk-publish.yml/dispatches');
  const body = JSON.parse(call.init.body);
  assert.equal(body.ref, 'main');
  assert.deepEqual(JSON.parse(body.inputs.article), good);
  assert.ok(!inbox.m.has('article:run-gemma-offline'));
  assert.equal(inbox.m.get('published:2026-12-30'), 'run-gemma-offline');
});

test('only one live article a day', async () => {
  const inbox = kv({'article:run-gemma-offline': JSON.stringify(good), 'published:2026-12-30': 'other'});
  const r = await run(env(inbox), now, () => assert.fail());
  assert.equal(r.reason, 'one a day');
});

test('the side copy is not limited to one a day', async () => {
  const inbox = kv({'article:run-gemma-offline': JSON.stringify(good), 'published:2026-12-30': 'other'});
  const r = await run(env(inbox, {BRANCH: 'techtalk-publisher-check-1230'}), now, async () => new Response(null, {status: 204}));
  assert.equal(r.sent, 'run-gemma-offline');
});

test('refuses other branches', async () => {
  const r = await run(env(kv(), {BRANCH: 'gh-pages'}), now, () => assert.fail());
  assert.match(r.skipped, /not allowed/);
});

test('rejects bad articles without calling GitHub', async () => {
  for (const bad of [{...good, category: 'Nepal'}, {...good, text: 'see https://x.com'}, {...good, comment: 'www.x.com'}, {...good, slug: 'Bad Slug'}, {...good, title: ''}]) {
    const inbox = kv({[`article:${bad.slug}`]: JSON.stringify(bad)});
    const r = await run(env(inbox), now, () => assert.fail());
    assert.ok(r.rejected !== undefined, JSON.stringify(r));
    assert.equal([...inbox.m.keys()].filter(k => k.startsWith('article:')).length, 0);
  }
  assert.throws(() => checkArticle('not json'));
});

test('retries a refused hand-over at most 5 times', async () => {
  const inbox = kv({'article:run-gemma-offline': JSON.stringify(good)});
  const refuse = async () => new Response('nope', {status: 401});
  for (let i = 1; i <= 5; i++) assert.equal((await run(env(inbox), now, refuse)).tries, i);
  assert.ok(!inbox.m.has('article:run-gemma-offline'));
  assert.match(inbox.m.get('error:run-gemma-offline'), /try 5: 401/);
});

test('Eastern date', () => {
  assert.equal(easternDate(new Date('2026-12-31T03:00:00Z')), '2026-12-30');
});
