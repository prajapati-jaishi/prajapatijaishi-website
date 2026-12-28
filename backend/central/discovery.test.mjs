import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const root = new URL('../../', import.meta.url);
const read = p => readFileSync(new URL(p,root),'utf8');
const home = read('index.html');
test('homepage exposes three direct sections and existing tools without script',()=>{
  const nav = home.match(/<nav class="discover"[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map(x=>x[1]), ['/apps/prazinvest/','/techhub/','/#breaktime']);
  const tools=home.match(/aria-label="Featured free tools">([\s\S]*?)<\/nav>/)[1];
  for(const [,href] of (nav+tools).matchAll(/href="([^"]+)"/g)){
    const [path,hash]=href.split('#');
    const file=path.slice(1)+(path.endsWith('/')?'index.html':'');
    assert.ok(existsSync(new URL(file,root)),href);
    if(hash)assert.ok(read(file).includes('id="'+hash+'"') || read(file).includes('data-page="'+hash+'"'),href);
  }
  assert.match(tools,/apps\/gully-cricket-3d\//);
  assert.match(tools,/apps\/gully-cricket\//);
});
test('original tour remains user initiated and map resources are deferred',()=>{
  assert.match(home,/id="me" role="button" tabindex="0"/);
  assert.match(home,/photo\.addEventListener\('click',choose\)/);
  assert.match(home,/function begin\(a,b,label\)\{loadMap\(\);/);
  assert.doesNotMatch(home,/\};loadMap\(\);/);
  assert.match(home,/id="tourExit"/);
  assert.match(home,/id="tourVoice"/);
});
test('sample portfolio wording does not promise live prices',()=>{
  assert.match(read('apps/prazinvest/index.html'),/This is a sample portfolio\. Market prices may be delayed or unavailable\./);
});
test('Break Time has both separate original cricket routes and the board games',()=>{
  const block=home.match(/<section class="bt-play"[\s\S]*?<\/section>/)[0];
  const links=[...block.matchAll(/href="([^"]+)"/g)].map(x=>x[1]);
  assert.deepEqual(links,['/apps/marriage/','/apps/gully-cricket/','/apps/gully-cricket-3d/','/apps/ludo/','/apps/chess/']);
  for(const url of links)assert.ok(existsSync(new URL(url.slice(1)+'index.html',root)));
});
test('TechHub features existing real guide pages and partnership page makes no claims about traffic',()=>{
  const section=read('techhub/index.html').match(/<section class="th-featured"[\s\S]*?<\/section>/)[0];
  for(const [,url] of section.matchAll(/href="([^"]+)"/g))assert.ok(existsSync(new URL(url.slice(1)+(url.endsWith('/')?'index.html':''),root)),url);
  assert.match(read('contact/index.html'),/id="partnerships"/);
  assert.match(read('contact/index.html'),/No audience size, impressions, pricing or placements are guaranteed/);
});
