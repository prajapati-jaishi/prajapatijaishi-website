// Interview prep reading view: page colours, text size and reading mode on a phone and a computer.
// Saves screenshots to $SHOTS for review.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const SHOTS=process.env.SHOTS||require('node:os').tmpdir();
const ORIGIN='http://127.0.0.1:8765';
const sizes={phone:[390,844],narrow:[500,900],computer:[1440,900]};
async function open(browser,[width,height],path){
 const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto(ORIGIN+'/robots.txt');await page.evaluate(()=>{localStorage.clear();sessionStorage.clear();localStorage.setItem('pj-analytics-consent-v1','no');});
 await page.goto(ORIGIN+path);await page.waitForTimeout(800);return {page,errors};
}
const shot=(page,name,full)=>page.screenshot({path:`${SHOTS}/${name}.png`,fullPage:!!full});
(async()=>{const browser=await chromium.launch({args:['--no-sandbox']});
 for(const [label,size] of Object.entries(sizes)){
  for(const slug of ['data-guard','architecture']){
   const {page,errors}=await open(browser,size,`/oracle/dba-interview-questions/${slug}/`);
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   assert.ok(overflow<=1,`${slug} ${label}: page is ${overflow}px wider than the screen`);
   assert.equal(await page.locator('.read-tools [data-read=focus]').count(),1);
   const clipped=await page.evaluate(()=>[...document.querySelectorAll('.topic-pills a')].filter(a=>a.scrollWidth>a.clientWidth+1).map(a=>a.textContent));
   assert.deepEqual(clipped,[],`${slug} ${label}: topic links are squashed`);
   if(slug==='data-guard'){
    await page.locator('details.qa#q2 summary').click();
    await shot(page,`${label}-1-dark`);
    await page.locator('.read-tools [data-theme=light]').click();
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.reading),'light');
    const slide=page.locator('.th-slide');
    if(await slide.isVisible()&&size[0]<1000){
     const light=await slide.evaluate(el=>{const [r,g,b]=getComputedStyle(el).color.match(/\d+/g).map(Number);return (r+g+b)/3});
     assert.ok(light<128,`Topics and lessons bar text is dark enough on a light page (${light})`);
    }
    const here=await page.locator('.topic-pills a[aria-current]').evaluate(el=>getComputedStyle(el).color);
    assert.equal(here,'rgb(255, 255, 255)','current topic link stays white on red in light colours');
    const save=page.locator('.reading-save');
    if(await save.count()){
     const [fg,bg]=await save.evaluate(el=>{const c=getComputedStyle(el);return [c.color,c.backgroundColor]});
     assert.notEqual(fg,bg,'reading list button is readable in light colours');
     assert.notEqual(fg,'rgb(255, 255, 255)','reading list button text is not white on a light page');
    }
    await shot(page,`${label}-2-light`);
    await page.locator('.read-tools [data-theme=sepia]').click();
    await page.locator('.read-tools [data-size="1"]').click();
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.readingSize),'1');
    await shot(page,`${label}-3-sepia-larger`);
    await page.locator('.read-tools [data-read=focus]').click();
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.focus),'on');
    assert.ok(!(await page.locator('.sitebar').isVisible()),'reading mode hides the top bar');
    assert.ok(await page.locator('.read-tools .toc').count()===1,'contents list moves into the reading panel');
    await page.evaluate(()=>scrollTo(0,1400));await page.waitForTimeout(200);
    assert.ok(await page.locator('.read-tools').isVisible(),'reading panel stays in view');
    await shot(page,`${label}-4-reading-mode`);
    await page.locator('.read-tools .toc button').click();
    await shot(page,`${label}-5-reading-mode-contents`);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.focus||''),'');
    // Settings are kept on the next page.
    await page.goto(ORIGIN+'/oracle/dba-interview-questions/');await page.waitForTimeout(500);
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.reading),'sepia');
    await shot(page,`${label}-6-main-page-sepia`);
   } else {
    await shot(page,`${label}-7-architecture`);
   }
   assert.deepEqual(errors,[],`${slug} ${label}: no script errors`);
   await page.close();
  }
 }
 await browser.close();console.log('interview reading view: ok');
})().catch(e=>{console.error(e);process.exit(1);});
