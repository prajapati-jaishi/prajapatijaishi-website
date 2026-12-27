// An owner-device review queue only. It never publishes or sends draft content anywhere.
const KEY='pj-editorial-drafts-v1';
const clean=(s,n)=>typeof s==='string'?s.trim().slice(0,n):'';
export function validateDraft(row){
 const title=clean(row?.title,140),summary=clean(row?.summary,1200),source=clean(row?.source,500),category=row?.category;
 if(!title||!summary||!['TechHub','PrazInvest','Break Time'].includes(category))return null;
 try{const u=new URL(source);if(u.protocol!=='https:'||u.username||u.password)return null;}catch{return null}
 return {title,summary,source,category};
}
export function draftsFrom(raw){
 try{const rows=JSON.parse(raw);if(!Array.isArray(rows))return [];return rows.slice(0,50).map(validateDraft).filter(Boolean)}catch{return []}
}
export function mountDrafts(root,authorized){
 const form=root.querySelector('form'),list=root.querySelector('ul'),status=root.querySelector('[role=status]');
 const read=()=>{try{return draftsFrom(localStorage.getItem(KEY))}catch{return []}};
 const write=rows=>{try{localStorage.setItem(KEY,JSON.stringify(rows));return true}catch{return false}};
 const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
 function draw(){
   list.replaceChildren();if(!authorized())return;
   const rows=read();for(const [i,r] of rows.entries()){
     const li=el('li',r.category+' · '+r.title+' — draft'),button=el('button','Remove');button.type='button';button.className='adm-btn';button.onclick=()=>{if(!authorized())return;status.textContent=write(read().filter((_,idx)=>idx!==i))?'Draft removed.':'Storage unavailable.';draw()};li.append(' ',button);list.append(li);
   }
 }
 form.addEventListener('submit',e=>{e.preventDefault();if(!authorized())return;const r=validateDraft(Object.fromEntries(new FormData(form)));if(!r){status.textContent='Enter a title, summary and HTTPS source.';return;}const rows=read();if(rows.length>=50){status.textContent='Draft limit reached. Export and remove older drafts.';return;}if(write([...rows,r])){form.reset();status.textContent='Draft saved locally. Review before publication.';draw()}else status.textContent='Storage unavailable.'});
 root.querySelector('[data-export]').onclick=()=>{if(!authorized())return;const url=URL.createObjectURL(new Blob([JSON.stringify({state:'draft',drafts:read()},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='editorial-drafts.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 return draw;
}
