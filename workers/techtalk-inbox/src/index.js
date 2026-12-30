// TechTalk inbox. The daily TECH TALK run (a scheduled Claude run with no access to this repository) drops
// one article into the INBOX KV namespace under the key "article:<slug>", as the JSON that
// scripts/techtalk-add.mjs reads. In the afternoon window this Worker checks the inbox every minute and hands
// the article to the "TechTalk publish" GitHub workflow, which adds it to the site. The Worker never changes
// the site itself, and it does nothing until the GITHUB_KEY secret is set.
//
// Keys it writes (kept two weeks): sent:<slug> when handed over, error:<slug> when GitHub refused it
// (it tries again next minute, at most 5 times), rejected:<slug> when the article failed the checks below,
// published:<date> for the one live article a day (date in US Eastern time).

export const MAX_ARTICLE = 30000;
export const MAX_TRIES = 5;
const TWO_WEEKS = 14 * 24 * 60 * 60;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LINK = /https?:\/\/|www\./i;
export const BRANCHES = ['main', 'techtalk-publisher-check-1230'];

// The same rules the site build applies, plus the daily run's own: no Nepal category, no links in the text.
export function checkArticle(raw) {
  if (typeof raw !== 'string' || raw.length > MAX_ARTICLE) throw new Error('article is missing or too long');
  let a;
  try { a = JSON.parse(raw); } catch { throw new Error('article is not JSON'); }
  if (!a || typeof a !== 'object' || Array.isArray(a)) throw new Error('article is not a JSON object');
  if (typeof a.slug !== 'string' || a.slug.length > 80 || !SLUG.test(a.slug)) throw new Error('bad slug');
  for (const field of ['title', 'category', 'text']) {
    if (typeof a[field] !== 'string' || !a[field].trim()) throw new Error(`"${field}" is missing`);
  }
  if (a.category.trim().toLowerCase() === 'nepal') throw new Error('the Nepal category is not used for daily articles');
  for (const field of ['text', 'comment']) {
    if (typeof a[field] === 'string' && LINK.test(a[field])) throw new Error(`"${field}" has a web address`);
  }
  return a;
}

// Today's date in US Eastern time, where the TECH TALK posting times are set.
export function easternDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'}).format(now);
}

export async function run(env, now = new Date(), fetchFn = fetch) {
  if (!env.GITHUB_KEY) return {skipped: 'no GITHUB_KEY secret yet'};
  const branch = env.BRANCH || 'main';
  if (!BRANCHES.includes(branch)) return {skipped: `branch ${branch} is not allowed`};
  const {keys} = await env.INBOX.list({prefix: 'article:'});
  if (!keys.length) return {empty: true};
  const name = keys[0].name, slug = name.slice('article:'.length);   // one article a minute at most
  const raw = await env.INBOX.get(name);
  if (raw == null) return {empty: true};
  let article;
  try {
    article = checkArticle(raw);
    if (article.slug !== slug) throw new Error('the key and the slug differ');
  } catch (e) {
    await env.INBOX.put(`rejected:${slug}`, e.message, {expirationTtl: TWO_WEEKS});
    await env.INBOX.delete(name);
    return {rejected: slug, reason: e.message};
  }
  const day = easternDate(now);
  if (branch === 'main' && await env.INBOX.get(`published:${day}`)) {
    await env.INBOX.put(`rejected:${slug}`, `one article already went live on ${day}`, {expirationTtl: TWO_WEEKS});
    await env.INBOX.delete(name);
    return {rejected: slug, reason: 'one a day'};
  }
  const res = await fetchFn(`https://api.github.com/repos/${env.REPO}/actions/workflows/${env.WORKFLOW}/dispatches`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GITHUB_KEY}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'techtalk-inbox',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ref: 'main', inputs: {article: JSON.stringify(article), branch}}),
  });
  if (res.status === 204) {
    await env.INBOX.put(`sent:${slug}`, JSON.stringify({at: now.toISOString(), branch}), {expirationTtl: TWO_WEEKS});
    if (branch === 'main') await env.INBOX.put(`published:${day}`, slug, {expirationTtl: TWO_WEEKS});
    await env.INBOX.delete(`tries:${slug}`);
    await env.INBOX.delete(name);
    return {sent: slug, branch};
  }
  const detail = `${res.status} ${(await res.text()).slice(0, 300)}`;
  const tries = Number(await env.INBOX.get(`tries:${slug}`) || 0) + 1;
  await env.INBOX.put(`error:${slug}`, `try ${tries}: ${detail}`, {expirationTtl: TWO_WEEKS});
  if (tries >= MAX_TRIES) {
    await env.INBOX.delete(`tries:${slug}`);
    await env.INBOX.delete(name);
  } else {
    await env.INBOX.put(`tries:${slug}`, String(tries), {expirationTtl: TWO_WEEKS});
  }
  return {error: slug, tries, detail};
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(run(env).then(r => console.log(JSON.stringify(r))));
  },
};
