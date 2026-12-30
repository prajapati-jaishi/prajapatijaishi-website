import test from 'node:test';
import assert from 'node:assert/strict';
import {articleFile, withFacebook, summaryOf, nepalNow} from '../../scripts/techtalk-add.mjs';
import {toArticle} from '../../scripts/techtalk.mjs';

const good = {slug: 'run-gemma-offline', title: 'Run Gemma offline with Ollama', category: 'AI',
  text: 'Not many people know this one.\n\nType: ollama run gemma4\nNo internet needed.', comment: 'On a Mac it uses the GPU.', image_alt: 'Text card'};

test('the daily run turns a post and its first comment into a published article', () => {
  const {slug, text} = articleFile(good, new Date('2026-12-30T07:10:00Z'));
  assert.equal(slug, 'run-gemma-offline');
  const a = toArticle(text, `${slug}.md`);
  assert.equal(a.status, 'published');
  assert.equal(a.format, 'post');
  assert.equal(a.date, '2026-12-30');
  assert.equal(a.time, '12:55', 'Nepal time');
  assert.equal(a.summary, 'Not many people know this one.');
  assert.match(text, /\n## More details\n\nOn a Mac it uses the GPU\.\n$/);
  assert.doesNotMatch(text, /facebook:/, 'the Facebook link is optional');
});

test('it refuses what would break the site or mislead readers', () => {
  for (const [change, why] of [[{slug: 'Bad Slug'}, /slug/], [{slug: 'topic'}, /kept for the list pages/], [{category: 'Gossip'}, /category/],
    [{title: 'Two\nlines'}, /one line/], [{title: 'x'.repeat(111)}, /longer than 110/], [{text: ' '}, /text/],
    [{facebook: 'https://evil.example/x'}, /facebook/], [{date: '30-12-2026'}, /date must look like/]])
    assert.throws(() => articleFile({...good, ...change}), why);
});

test('the feed text is the first paragraph, cut to fit', () => {
  assert.equal(summaryOf('One line\nand the next.\n\nSecond paragraph.'), 'One line and the next.');
  const long = 'Word '.repeat(80).trim();
  assert.ok(summaryOf(long).length <= 300);
  assert.ok(summaryOf(long).endsWith('…'));
  assert.deepEqual(nepalNow(new Date('2026-12-31T18:30:00Z')), {date: '2027-01-01', time: '00:15'});
});

test('the Facebook address can be added later, once', () => {
  const {text} = articleFile(good);
  const once = withFacebook(text, 'https://www.facebook.com/1833525682114158/posts/1');
  const twice = withFacebook(once, 'https://www.facebook.com/1833525682114158/posts/2');
  assert.equal((twice.match(/^facebook:/gm) || []).length, 1);
  assert.match(twice, /facebook: https:\/\/www\.facebook\.com\/1833525682114158\/posts\/2\n---\n/);
  assert.equal(toArticle(twice, 'run-gemma-offline.md').facebook, 'https://www.facebook.com/1833525682114158/posts/2');
  assert.throws(() => withFacebook(text, 'javascript:alert(1)'));
});
