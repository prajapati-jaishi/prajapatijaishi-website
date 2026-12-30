// TechTalk feed and article pages on a phone, a tablet and a computer. Saves screenshots to $SHOTS for review.
// The workflow first builds the draft sample into techhub/techtalk/ (on the test machine only), so there is a post to show.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const SHOTS=process.env.SHOTS||require('node:os').tmpdir();
const ORIGIN='http://127.0.0.1:8765';
const sizes={phone:[390,844],narrow:[500,900],tablet:[820,1180],computer:[1440,900]};
async function open(browser,[width,height],path){
 const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto(ORIGIN+'/robots.txt');await page.evaluate(()=>{localStorage.clear();sessionStorage.clear();localStorage.setItem('pj-analytics-consent-v1','no');});
 await page.goto(ORIGIN+path);await page.waitForTimeout(600);return {page,errors};
}
const wider=page=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
(async()=>{const browser=await chromium.launch({args:['--no-sandbox']});
 for(const [label,size] of Object.entries(sizes)){
  // The feed
  let {page,errors}=await open(browser,size,'/techhub/techtalk/');
  assert.ok(await wider(page)<=1,`feed ${label}: wider than the screen`);
  assert.ok(await page.locator('.tt-card').count()>=1,'the feed shows a post');
  const pic=await page.locator('.tt-card img').first().boundingBox();
  assert.ok(pic.width>=Math.min(300,size[0]-60),`feed ${label}: the picture is ${pic.width}px wide`);
  assert.ok(await page.locator('.th-menu details summary',{hasText:'TechTalk'}).count()===1,'the side menu has TechTalk');
  assert.ok(await page.locator('.th-menu a',{hasText:'Headlines from the web'}).count()===1,'the side menu names the outside headlines');
  // The side column: beside the posts on a computer, under them on smaller screens.
  const feedBox=await page.locator('.tt-feed').boundingBox(),sideBox=await page.locator('.tt-side').boundingBox();
  if(size[0]>=1440) assert.ok(sideBox.x>=feedBox.x+feedBox.width&&sideBox.y<feedBox.y+200,`feed ${label}: the side column stands beside the posts`);
  else assert.ok(sideBox.y>=feedBox.y+feedBox.height-1,`feed ${label}: the side column comes after the posts`);
  assert.ok(await page.locator('.tt-cats a').count()>=3,'the feed shows its categories');
  assert.equal(await page.locator('.tt-card').count(),5,'the feed shows the latest 5 posts');
  assert.equal(await page.locator('.tt-short').count(),4,'older posts are short');
  assert.ok(await page.locator('.tt-short .tt-row i').first().isVisible(),'See more shows');
  assert.ok(await page.locator('.tt-pages a[rel=next]').isVisible(),'the feed has a Next button');
  await page.screenshot({path:`${SHOTS}/${label}-1-feed.png`});
  // A category page: only its own posts, its button marked, and no sideways scrolling of the page.
  await page.locator('.tt-cats a',{hasText:'Tips and how-to'}).click();await page.waitForTimeout(500);
  assert.match(page.url(),/\/techhub\/techtalk\/topic\/tips\/$/);
  assert.ok(await wider(page)<=1,`category ${label}: wider than the screen`);
  assert.equal(await page.locator('.tt-cats a[aria-current=page]').innerText().then(t=>t.startsWith('Tips and how-to')),true);
  await page.screenshot({path:`${SHOTS}/${label}-1b-category.png`});
  await page.locator('.tt-pages a[rel=next]').click();await page.waitForTimeout(500);
  assert.match(page.url(),/\/topic\/tips\/page\/2\/$/);
  assert.ok(await wider(page)<=1,`category page 2 ${label}: wider than the screen`);
  await page.screenshot({path:`${SHOTS}/${label}-1c-page-2.png`,fullPage:true});
  assert.equal(await page.locator('.tt-link').count(),0,'page 2 has only short posts');
  await page.locator('.tt-row').first().click();await page.waitForTimeout(600);
  assert.match(page.url(),/\/techhub\/techtalk\/[a-z0-9-]+\/$/);
  // The article
  assert.ok(await wider(page)<=1,`article ${label}: wider than the screen`);
  for(const sel of ['.tt-hero img','.tt-actions .tt-like','.tt-actions .tt-fb','.tt-actions .tt-wa']) assert.ok(await page.locator(sel).isVisible(),`article ${label}: ${sel} is visible`);
  if(await page.locator('.tt-readmore').count()) assert.ok(await page.locator('.tt-readmore').isVisible(),`article ${label}: the Read more box is visible`); // only articles with source links have one
  const like=page.locator('.tt-like');
  await like.click();assert.equal(await like.getAttribute('aria-pressed'),'true');
  await page.reload();await page.waitForTimeout(300);assert.equal(await like.getAttribute('aria-pressed'),'true','the like is kept on this device');
  await page.screenshot({path:`${SHOTS}/${label}-2-article.png`,fullPage:true});
  assert.deepEqual(errors,[],`${label}: no script errors`);
  await page.close();
 }
 // The Tech Hub front page shows the newest TechTalk posts above the headlines from other sites.
 for(const [label,size] of Object.entries(sizes)){
  const {page,errors}=await open(browser,size,'/techhub/');
  assert.equal(await page.locator('.th-tt .th-tt-item').count(),3,`tech hub ${label}: three TechTalk posts`);
  assert.ok(await page.locator('.th-tt').isVisible(),`tech hub ${label}: the TechTalk posts show`);
  const tt=await page.locator('.th-tt').boundingBox(),news=await page.locator('#webNews').boundingBox();
  assert.ok(tt.y<news.y,`tech hub ${label}: TechTalk comes before the headlines`);
  assert.ok(await wider(page)<=1,`tech hub ${label}: wider than the screen`);
  await page.screenshot({path:`${SHOTS}/${label}-3-tech-hub.png`});
  assert.deepEqual(errors,[],`tech hub ${label}: no script errors`);
  await page.close();
 }
 await browser.close();console.log('techtalk pages: ok');
})().catch(e=>{console.error(e);process.exit(1);});
