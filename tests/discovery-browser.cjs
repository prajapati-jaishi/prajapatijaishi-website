const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({args:['--no-sandbox']});for(const [width,height] of [[1365,900],[768,1024],[390,844],[320,568]]){
const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});let errors=[],externalMap=0;
await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname==='127.0.0.1')return r.continue();if(/world-atlas|d3-geo|topojson/.test(u.href))externalMap++;return r.abort()});
page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:8765/');await page.evaluate(()=>localStorage.setItem('pj-analytics-consent-v1','no'));await page.reload();await page.waitForTimeout(300);
const cards=page.locator('.discover-card');assert.equal(await cards.count(),3);assert.equal(await cards.first().isVisible(),true);assert.equal(await cards.last().isVisible(),true);
const layout=await page.evaluate(()=>{const n=document.querySelector('.stage-ui');return {scrollWidth:n.scrollWidth,clientWidth:n.clientWidth,scrollHeight:n.scrollHeight,clientHeight:n.clientHeight,cards:[...document.querySelectorAll('.discover-card')].map(e=>{let r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}})}});
assert.ok(layout.scrollWidth<=layout.clientWidth+1,JSON.stringify(layout)); assert.ok(layout.cards.every(r=>r.left>=0&&r.right<=width+1)); assert.equal(externalMap,0);

await page.locator('#me').click();assert.ok(await page.locator('#launchChoice').isVisible());await page.locator('#launchCancel').click();assert.ok(!(await page.locator('#launchChoice').isVisible()));
await cards.last().click();await page.waitForTimeout(200);assert.ok(await page.locator('.bt-play').isVisible());assert.equal(await page.locator('.bt-play-grid a').count(),4);await page.goto('http://127.0.0.1:8765/techhub/');await page.waitForTimeout(200);assert.ok(await page.locator('.th-featured').isVisible());assert.equal(await page.locator('.th-featured-grid a').count(),4);await page.goto('http://127.0.0.1:8765/techhub/#oracle');await page.waitForTimeout(100);assert.ok(!(await page.locator('.th-featured').isVisible()));console.log(width+'x'+height,JSON.stringify(layout), 'page errors:',errors);await page.close()}
await browser.close()})().catch(e=>{console.error(e);process.exit(1)})
