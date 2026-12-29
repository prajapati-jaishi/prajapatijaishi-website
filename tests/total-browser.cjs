// PrazInvest Overview total: guest on phones and a signed-in account on a computer and a phone, against a stand-in API.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const SHOTS=process.env.SHOTS||require('node:os').tmpdir();
const ORIGIN='http://127.0.0.1:8765', API='https://api.prajapatijaishi.com.np';
const usd={npr:136,inr:85,eur:0.92,gbp:0.79,aud:1.52,btc:0.00001,xau:0.0005,xag:0.03};
const live=[{symbol:'NABIL',ltp:520,name:'Nabil Bank',last_updated:'2026-12-28T15:00:00'},{symbol:'CHCL',ltp:400,name:'Chilime',last_updated:'2026-12-28T15:00:00'}];
const day=n=>new Date(Date.now()-n*864e5).toLocaleDateString('en-CA');
const history=[];for(let i=60;i>=1;i--)history.push([day(i),100+i%3,95,0,136,85,0.92,0.79,1.52]);
function server(state){return async route=>{const req=route.request(),u=new URL(req.url()),cors={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Headers':'Content-Type, X-Expected-Owner','Access-Control-Allow-Methods':'GET, POST','Content-Type':'application/json'};
 const send=(data,status=200)=>route.fulfill({status,headers:cors,body:JSON.stringify(data)});
 if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
 if(!state.signedIn)return send({error:'no'},401);
 const p=u.pathname;state.calls.push(req.method()+' '+p);
 if(p==='/v1/me')return send({user:{id:'u1',display_name:'Test'}});
 if(p==='/v1/portfolios')return send({portfolios:state.portfolios});
 if(p==='/v1/matches')return send({matches:[]});
 const m=p.match(/^\/v1\/portfolios\/(\w+)\/(transactions|watchlist|snapshots)$/);if(m)return send({[m[2]]:m[2]==='transactions'?state.tx[m[1]]||[]:[]});
 if(p==='/v1/preferences'){if(req.method()==='POST'){state.prefs=JSON.parse(req.postData()).data;return send({ok:true});}return send({preferences:{settings_json:JSON.stringify(state.prefs)}});}
 if(p==='/v1/apps/prazinvest/overview'){if(req.method()==='POST'){const b=JSON.parse(req.postData());if(b.revision!==(state.record?state.record.revision:null))return send({error:'conflict'},409);state.record={revision:b.revision===null?0:b.revision+1,data_json:JSON.stringify(b.data)};state.writes++;return send({revision:state.record.revision},b.revision===null?201:200);}return send({record:state.record});}
 return send({error:'not found'},404);};}
async function open(browser,[width,height],state,setup){
 const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=new URL(r.request().url());
  if(u.hostname==='127.0.0.1')return r.continue();
  if(u.hostname==='api.prajapatijaishi.com.np')return server(state)(r);
  if(/currency-api/.test(u.href))return r.fulfill({contentType:'application/json',body:JSON.stringify({date:'2026-12-28',usd})});
  if(/market\/live\.json/.test(u.href))return r.fulfill({contentType:'application/json',body:JSON.stringify(live)});
  if(/yonepse/.test(u.href))return r.fulfill({contentType:'application/json',body:'[]'});
  return r.abort();});
 // Saved data is put in place on a page with no scripts, so the dashboard first opens with it.
 await page.goto(ORIGIN+'/robots.txt');await page.evaluate(s=>{localStorage.clear();localStorage.setItem('pj-analytics-consent-v1','no');for(const [k,v] of Object.entries(s))localStorage.setItem(k,JSON.stringify(v));},setup);
 await page.goto(ORIGIN+'/apps/prazinvest/');await page.waitForTimeout(1500);return {page,errors};
}
const text=(page,sel)=>page.locator(sel).innerText();
(async()=>{const browser=await chromium.launch({args:['--no-sandbox']});
 const device={'sharehub-portfolio-v1':[{symbol:'NABIL',qty:10,buy:500,price:500}],'prazinvest-global-v1':{rows:[{symbol:'Bitcoin',kind:'Crypto',currency:'USD',qty:0.01,buy:60000,price:90000},{symbol:'Gold',kind:'Gold',currency:'NPR',qty:2,buy:150000,price:160000,unit:'tola'}],base:'USD',fx:136,nepse:true}};
 // Guest on a phone, with 60 days saved before.
 for(const size of [[390,844],[320,568]]){
  const state={signedIn:false,calls:[]};const {page,errors}=await open(browser,size,state,{...device,'prazinvest-total-v1':{base:'NPR',cash:[],history}});
  const v=await text(page,'#total-value');assert.match(v,/^NPR [\d,]+\.\d\d$/,v);
  assert.equal(await page.locator('#total-groups .bar-row').count(),3);
  assert.ok(await page.locator('#total-crypto').isVisible());
  await page.locator('#total-cash-box summary').click();await page.locator('#total-cash-name').fill('Bank savings');await page.locator('#total-cash-amount').fill('50000');await page.locator('#total-cash-save').click();
  await page.waitForTimeout(200);assert.match(await text(page,'#total-cash-status'),/Saved on this device/);
  assert.equal(await page.locator('#total-groups .bar-row').count(),4);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('prazinvest-total-v1')));assert.equal(saved.cash.length,1);assert.equal(saved.history.at(-1)[0],new Date().toLocaleDateString('en-CA'));assert.equal(saved.history.length,61);
  assert.ok(await page.locator('#total-plot svg').count()===1);
  await page.locator('#total-months-box summary').click();assert.ok(await page.locator('#total-months tr').count()>=2);
  await page.locator('#total-ranges [data-days="0"]').click();
  await page.locator('#total-currency').selectOption('GBP');assert.match(await text(page,'#total-value'),/^GBP /);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('prazinvest-total-v1')).base),'GBP');
  const wide=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert.ok(wide[0]<=wide[1]+1,'overflow '+wide);
  await page.locator('#total-sources-box summary').click();
  await page.locator('#total').screenshot({path:SHOTS+'/guest-'+size[0]+'.png'});
  assert.deepEqual(errors,[]);await page.close();console.log('guest ok',size);
 }
 // Signed in on a computer: account portfolios, currency from settings, saving in the account.
 for(const size of [[1365,900],[390,844]]){
  const tx={p1:[{id:'a',symbol:'NABIL',kind:'BUY',quantity_decimal:'20',unit_price_decimal:'480',fee_decimal:'0',currency:'NPR',trade_date:'2026-01-05'},{id:'b',symbol:'CHCL',kind:'BUY',quantity_decimal:'10',unit_price_decimal:'350',fee_decimal:'0',currency:'NPR',trade_date:'2026-02-05'},{id:'c',symbol:'CHCL',kind:'SELL',quantity_decimal:'5',unit_price_decimal:'420',fee_decimal:'0',currency:'NPR',trade_date:'2026-03-05'}],p2:[{id:'d',symbol:'AAPL',kind:'BUY',quantity_decimal:'3',unit_price_decimal:'190',fee_decimal:'0',currency:'USD',trade_date:'2026-04-01'}]};
  const state={signedIn:true,calls:[],writes:0,portfolios:[{id:'p1',name:'Main',market:'NEPAL',currency:'NPR'},{id:'p2',name:'US shares',market:'GLOBAL',currency:'USD'}],tx,prefs:{market:'NEPAL',currency:'USD',language:'en'},record:null};
  const {page,errors}=await open(browser,size,state,{...device,'prazinvest-total-v1':{base:'NPR',cash:[{name:'Old wallet',amount:100,currency:'NPR'}],history:history.slice(-3)}});
  await page.waitForTimeout(800);
  assert.match(await text(page,'#total-value'),/^USD /);
  await page.locator('#total-sources-box summary').click();const src=await text(page,'#total-sources');assert.match(src,/Main/);assert.match(src,/US shares/);assert.match(src,/at cost/);assert.match(src,/Not counted, so shares/);
  assert.equal(state.writes,1,'one daily save');const rec=JSON.parse(state.record.data_json);assert.equal(rec.history.length,1);
  // value: NABIL 20*520 + CHCL 5*400 = 12400 NPR = 91.18 USD; AAPL 570 USD at cost; bitcoin 0.01/0.00001... + gold
  await page.locator('#total-cash-box summary').click();assert.ok(await page.locator('#total-copy').isVisible());assert.match(await text(page,'#total-copy'),/1 cash entry and 3 saved days/);await page.locator('#total-copy').click();await page.waitForTimeout(300);
  const rec2=JSON.parse(state.record.data_json);assert.equal(rec2.cash.length,1);assert.equal(rec2.history.length,4);assert.ok(!(await page.locator('#total-copy').isVisible()));
  await page.locator('#total-currency').selectOption('AUD');await page.waitForTimeout(200);assert.equal(state.prefs.currency,'AUD');assert.equal(state.prefs.language,'en');
  // another device saved meanwhile: the cash edit is made again on top
  state.record={revision:state.record.revision+5,data_json:JSON.stringify({v:1,cash:[{name:'Phone cash',amount:5,currency:'USD'}],history:rec2.history})};
  await page.locator('#total-cash-name').fill('Savings');await page.locator('#total-cash-amount').fill('1000');await page.locator('#total-cash-save').click();await page.waitForTimeout(400);
  assert.deepEqual(JSON.parse(state.record.data_json).cash.map(c=>c.name),['Phone cash','Savings']);assert.match(await text(page,'#total-cash-status'),/Saved in your account/);
  await page.locator('#total-device').check();await page.waitForTimeout(100);assert.match(await text(page,'#total-sources'),/NEPSE list on this device\s*1 stock/);
  const wide=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert.ok(wide[0]<=wide[1]+1,'overflow '+wide);
  await page.screenshot({path:SHOTS+'/account-'+size[0]+'.png',fullPage:false});await page.locator('#total').screenshot({path:SHOTS+'/account-total-'+size[0]+'.png'});
  assert.deepEqual(errors,[]);await page.close();console.log('account ok',size);
 }
 // Global Portfolio and the account page still load without errors.
 for(const path of ['/apps/global-portfolio/','/account/']){const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());await page.goto(ORIGIN+path);await page.waitForTimeout(500);assert.deepEqual(errors,[],path);await page.close();}
 await browser.close();console.log('all ok');})().catch(e=>{console.error(e);process.exit(1);});
