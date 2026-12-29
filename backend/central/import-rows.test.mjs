import test from 'node:test';import assert from 'node:assert/strict';import {deflateRawSync} from 'node:zlib';
import {findColumns,dayFirst,readDate,toRows,markSame,plan,batches,closing} from '../../account/import-rows.mjs';
import {readTable} from '../../js/table-file.mjs';
const HEAD='"S.N","Scrip","Transaction Date","Credit Quantity","Debit Quantity","Balance After Transaction","History Description"';
const csv=(...rows)=>new Blob([[HEAD,...rows].join('\n')]);
const o={today:'2026-12-29'};
const read=async(blob,opts=o)=>{const t=await readTable(blob),f=findColumns(t);return {f,...toRows(t,f,opts)};};
test('Mero Share history becomes purchases, bonus, rights and sales',async()=>{
 const r=await read(csv('1,NABIL,2026-05-02,-,30,95,ON-DR TD:351119 TX:607220 1301230000099999 SET:1211002025190','2,NABIL,2026-04-01,20,-,125,CA-Rights 00011980 R-20% 81/82 CREDIT','3,NABIL,2026-03-01,5,-,105,CA-Bonus 00012045 B-15%-81/82 CREDIT','4,NABIL,2026-02-01,90,-,100,ON-CR TD:340210 TX:590110 1301230000099999 SET:1211002025156','5,NABIL,2026-01-01,10,-,10,INITIAL PUBLIC OFFERING 00011567 IPO-2082 CREDIT','6,XYZ,2026-01-01,10,-,10,CA-Merger 0001 CREDIT'));
 assert.equal(r.f.mero,true);assert.deepEqual(r.rows.map(x=>[x.kind,x.qty,x.price]),[['SELL','30',null],['RIGHTS','20','100'],['BONUS','5','0'],['BUY','90',null],['BUY','10','100'],['BUY','10',null]]);assert.match(r.rows[5].note,/merger/);
 const p=plan(r.rows,[],'NPR',false);assert.equal(p.held.get('NABIL'),95);assert.ok(r.balances.get('NABIL').any.has('95'));assert.equal(p.missing.length,3);assert.equal(p.wrong.size,0);
});
test('bad lines are reported and never guessed',async()=>{const r=await read(csv('1,NABIL,2083-01-02,10,-,10,ON-CR','2,NABIL,2026-13-02,10,-,10,ON-CR','3,NABIL,2026-01-02,10,5,10,ON-CR','4,NABIL,2027-01-02,10,-,10,ON-CR','5,<b>,2026-01-02,10,-,10,ON-CR','Total,,,,,,'));assert.equal(r.rows.length,0);assert.equal(r.problems.length,5);assert.match(r.problems[0].why,/Nepali/);});
test('dates are read the way the file writes them',()=>{assert.equal(dayFirst(['03/04/2026','13/04/2026']),true);assert.equal(dayFirst(['03/04/2026','04/13/2026']),false);assert.equal(dayFirst(['03/04/2026']),null);assert.equal(readDate('13/4/2026',true),'2026-04-13');assert.equal(readDate('4/13/2026',false),'2026-04-13');assert.equal(readDate('2026-02-30',null),null);assert.equal(readDate('2026-02-03T00:00:00',null),'2026-02-03');});
test('a broker sheet in Excel is read, with title rows and real dates',async()=>{
 const enc=s=>Buffer.from(s),files={'xl/workbook.xml':'<workbook><sheets><sheet name="A" sheetId="1" r:id="rId1"/></sheets></workbook>','xl/_rels/workbook.xml.rels':'<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>','xl/styles.xml':'<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>','xl/sharedStrings.xml':'<sst><si><t>Trades &amp; fees</t></si><si><t>Symbol</t></si><si><r><t>NA</t></r><r><t>BIL</t></r></si></sst>',
 'xl/worksheets/sheet1.xml':'<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2" t="inlineStr"><is><t>Trade Date</t></is></c><c r="C2" t="inlineStr"><is><t>Type</t></is></c><c r="D2" t="inlineStr"><is><t>Qty</t></is></c><c r="F2" t="inlineStr"><is><t>Rate</t></is></c></row><row r="3"><c r="A3" t="s"><v>2</v></c><c r="B3" s="1"><v>46054</v></c><c r="C3" t="inlineStr"><is><t>Buy</t></is></c><c r="D3"><v>1000</v></c><c r="E3"/><c r="F3"><v>512.50</v></c></row></sheetData></worksheet>'};
 const local=[],central=[];let at=0;for(const [n,t] of Object.entries(files)){const z=deflateRawSync(enc(t)),name=enc(n),l=Buffer.alloc(30),c=Buffer.alloc(46);l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(name.length,26);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(8,10);c.writeUInt32LE(z.length,20);c.writeUInt16LE(name.length,28);c.writeUInt32LE(at,42);local.push(l,name,z);central.push(c,name);at+=30+name.length+z.length;}
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(5,10);end.writeUInt32LE(at,16);
 const r=await read(new Blob([...local,...central,end]));assert.deepEqual(r.rows.map(x=>[x.symbol,x.date,x.kind,x.qty,x.price]),[['NABIL','2026-02-01','BUY','1000','512.5']]);
 await assert.rejects(readTable(new Blob(['PK broken'])),/could not be read/);await assert.rejects(readTable(new Blob(['%PDF-1.5'])),/PDF/);
});
const saved=(kind,q,date,symbol='NABIL')=>({id:kind+q+date,symbol,kind,quantity_decimal:q,unit_price_decimal:kind==='BONUS'?'0':'9',fee_decimal:'0',currency:'NPR',trade_date:date});
const mine=(kind,qty,date,price='5')=>({symbol:'NABIL',kind,qty,price,fee:'0',date,use:true});
test('rows already saved are found once each, even a few days apart',()=>{const rows=[mine('BUY','10','2026-02-03'),mine('BUY','10','2026-02-03'),mine('BUY','10','2026-06-01')];const left=markSame(rows,[saved('BUY','10','2026-02-01'),saved('BUY','7','2026-02-01')]);assert.deepEqual(rows.map(r=>r.same),[true,false,false]);assert.deepEqual(left.map(t=>t.quantity_decimal),['7']);});
test('the plan finds impossible histories and replaces everything but dividends',()=>{
 assert.ok(plan([mine('SELL','10','2026-02-03')],[],'NPR',false).wrong.has('NABIL'));
 const have=[saved('BUY','10','2026-01-01'),saved('CASH_DIVIDEND','10','2026-03-01')],rows=[mine('BUY','10','2026-02-01')];assert.equal(plan(rows,have,'NPR',false).held.get('NABIL'),20);assert.equal(plan(rows,have,'NPR',true).held.get('NABIL'),10);
});
test('requests keep each stock together',()=>{const rows=[];for(let s=0;s<5;s++)for(let i=0;i<100;i++)rows.push({symbol:'S'+s});assert.deepEqual(batches(rows).map(b=>b.length),[200,200,100]);assert.equal(batches(Array.from({length:251},()=>({symbol:'A'}))),null);});
test('the closing price comes from that day or the last one before it',()=>{const f=[{dates:['2026-01-30'],series:{A:[[0,90]]}},{dates:['2026-02-01','2026-02-05'],series:{A:[[1,110],[0,100]]}}];assert.equal(closing(f,'A','2026-02-03'),100);assert.equal(closing(f,'A','2026-01-31'),90);assert.equal(closing(f,'B','2026-02-03'),null);assert.equal(closing([null,null],'A','2026-02-03'),null);});
