// Only explicit bookmarks on this device. No automatic history or network transmission.
const KEY='pj-reading-list-v1';
export function guidePath(path) {
  if(typeof path!=='string'||path.length>200)return null;
  const normalized=path.replace(/\/index\.html$/,'/');
  return /^\/techhub\/[a-z0-9-]+\.html$/.test(normalized)||/^\/oracle\/(?:[a-z0-9-]+\/)+$/.test(normalized)?normalized:null;
}
export function parseReadingList(raw){
  try{const value=JSON.parse(raw);if(!Array.isArray(value))return [];
    const seen=new Set(),result=[];for(const row of value){const path=guidePath(row?.path);if(!path||seen.has(path)||typeof row.title!=='string'||!row.title.trim()||row.title.length>140)continue;seen.add(path);result.push({path,title:row.title});if(result.length===100)break;}return result;
  }catch{return []}
}
export function toggleSaved(rows,path,title){
  path=guidePath(path);
  if(!path||typeof title!=='string'||!title.trim())return rows;
  if(rows.some(r=>r.path===path))return rows.filter(r=>r.path!==path);
  return [{path,title:title.trim().slice(0,140)},...rows].slice(0,100);
}
const read=()=>{try{return parseReadingList(localStorage.getItem(KEY))}catch{return []}};
const write=rows=>{try{localStorage.setItem(KEY,JSON.stringify(rows));return true}catch{return false}};
const make=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
export function mountArticle(){
  const article=document.querySelector('article.post'),heading=document.querySelector('h1'),path=guidePath(location.pathname);
  if(!article||!heading||!path)return;
  const row=make('div',''),btn=make('button',''),status=make('span','');
  btn.type='button';btn.className='th-btn reading-save';status.setAttribute('role','status');row.className='reading-actions';row.append(btn,status);article.prepend(row);
  function update(){const saved=read().some(x=>x.path===path);btn.textContent=saved?'Remove from reading list':'Save to reading list';btn.setAttribute('aria-pressed',String(saved))}
  btn.onclick=()=>{const next=toggleSaved(read(),path,heading.textContent);status.textContent=write(next)?'Saved reading list updated on this device.':'Storage unavailable. Reading list was not changed.';update()};
  addEventListener('storage',e=>{if(e.key===KEY||e.key===null)update()});update();
}
export function mountReadingList(){
  const root=document.getElementById('saved-reading'),list=document.getElementById('saved-reading-list'),status=document.getElementById('saved-reading-status');
  if(!root||!list||!status)return;
  function render(){
    const rows=read();list.replaceChildren();
    if(!rows.length){list.append(make('p','No saved guides yet. Open a guide and select Save to reading list.'));return}
    for(const r of rows){const item=make('li',''),a=make('a',r.title),btn=make('button','Remove');a.href=r.path;btn.type='button';btn.className='th-btn';btn.setAttribute('aria-label','Remove '+r.title);btn.onclick=()=>{const next=read().filter(x=>x.path!==r.path);status.textContent=write(next)?'Guide removed.':'Could not update reading list.';render();root.querySelector('h2').focus()};item.append(a,btn);list.append(item)}
  }
  addEventListener('storage',e=>{if(e.key===KEY||e.key===null)render()});addEventListener('pageshow',render);render();
}
