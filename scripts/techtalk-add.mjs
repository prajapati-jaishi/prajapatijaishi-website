// Adds one published TechTalk article from a JSON file, for the daily TECH TALK run that has no one watching.
//
//   node scripts/techtalk-add.mjs article.json              writes content/techtalk/<slug>.md and prints the slug
//   node scripts/techtalk-add.mjs --facebook <slug> <url>   adds the Facebook post's address to an article later
//
// article.json:
//   {"slug": "run-gemma-offline-with-ollama",       small letters, numbers and dashes; becomes the address
//    "title": "Run Gemma offline with Ollama",      up to 110 characters
//    "category": "AI",                               one of the categories at the top of scripts/techtalk.mjs
//    "text": "The Facebook post, line breaks kept",
//    "comment": "The first comment, optional",       shown under a "More details" heading
//    "image_alt": "What the picture shows",          optional
//    "date": "2026-12-30", "time": "12:55"}          optional; Nepal time now when left out
//
// It refuses a slug that is already used, so a second run can never overwrite an article.
// scripts/techtalk-publish.sh runs this, draws the share picture, rebuilds the pages and pushes them.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {toArticle, CATEGORIES} from './techtalk.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'content/techtalk');
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FACEBOOK = /^https:\/\/(www\.)?facebook\.com\/[^\s"<>]+$/;

// Today's date and time in Nepal, which is where the TECH TALK page posts from.
export function nepalNow(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Kathmandu', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'})
    .formatToParts(now).map(x => [x.type, x.value]));
  return {date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`};
}

// The feed text: the post's first paragraph, cut at a sentence or word to fit 300 characters.
export function summaryOf(text) {
  const first = text.trim().split(/\n\s*\n/)[0].replace(/\s*\n\s*/g, ' ').trim();
  if (first.length <= 300) return first;
  const cut = first.slice(0, 297), stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  return stop > 120 ? cut.slice(0, stop + 1) : cut.slice(0, cut.lastIndexOf(' ')) + '…';
}

const oneLine = (v, name, max) => {
  if (typeof v !== 'string' || !v.trim()) throw new Error(`"${name}" is missing`);
  if (/[\r\n]/.test(v)) throw new Error(`"${name}" must be one line`);
  if (v.trim().length > max) throw new Error(`"${name}" is longer than ${max} characters`);
  return v.trim();
};

// Turns the JSON into the article file's text, checked the same way the site build checks every article.
export function articleFile(input, now = new Date()) {
  const slug = oneLine(input.slug, 'slug', 80);
  if (!SLUG.test(slug)) throw new Error('"slug" must be small letters, numbers and dashes, like run-gemma-offline');
  const title = oneLine(input.title, 'title', 110);
  const category = oneLine(input.category, 'category', 40);
  if (!CATEGORIES.some(c => c.name === category)) throw new Error(`"category" must be one of: ${CATEGORIES.map(c => c.name).join(', ')}`);
  if (typeof input.text !== 'string' || !input.text.trim()) throw new Error('"text" is missing');
  const when = nepalNow(now), date = input.date ?? when.date, time = input.time ?? when.time;
  const meta = [`title: ${title}`, `summary: ${summaryOf(input.text)}`, `date: ${date}`, `time: ${time}`, `category: ${category}`, 'status: published', 'format: post'];
  if (input.image_alt != null) meta.push(`image_alt: ${oneLine(input.image_alt, 'image_alt', 200)}`);
  if (input.facebook != null) {
    if (!FACEBOOK.test(input.facebook)) throw new Error('"facebook" must be a https://www.facebook.com/ address');
    meta.push(`facebook: ${input.facebook}`);
  }
  let body = input.text.trim().replace(/\r\n?/g, '\n');
  if (typeof input.comment === 'string' && input.comment.trim()) body += `\n\n## More details\n\n${input.comment.trim().replace(/\r\n?/g, '\n')}`;
  const text = `---\n${meta.join('\n')}\n---\n${body}\n`;
  toArticle(text, `${slug}.md`); // throws with a plain message if anything would break the build
  return {slug, text};
}

// Adds or replaces the facebook: line of an existing article.
export function withFacebook(text, url) {
  if (!FACEBOOK.test(url)) throw new Error('the address must start with https://www.facebook.com/');
  const end = text.indexOf('\n---', 4);
  if (!text.startsWith('---\n') || end < 0) throw new Error('the article file has no --- block');
  const head = text.slice(4, end).split('\n').filter(l => !l.startsWith('facebook:'));
  head.push(`facebook: ${url}`);
  return `---\n${head.join('\n')}${text.slice(end)}`;
}

function main(args) {
  if (args[0] === '--facebook') {
    const [, slug, url] = args, file = join(DIR, `${slug}.md`);
    if (!slug || !SLUG.test(slug) || !existsSync(file)) throw new Error(`no article named ${slug}`);
    const text = withFacebook(readFileSync(file, 'utf8'), url || '');
    toArticle(text, `${slug}.md`);
    writeFileSync(file, text);
    console.log(slug);
    return;
  }
  if (!args[0]) throw new Error('usage: node scripts/techtalk-add.mjs article.json');
  const {slug, text} = articleFile(JSON.parse(readFileSync(args[0], 'utf8')));
  const file = join(DIR, `${slug}.md`);
  if (existsSync(file)) { console.error(`${slug} is already an article; pick another slug`); process.exit(2); }
  writeFileSync(file, text);
  console.log(slug);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
}
