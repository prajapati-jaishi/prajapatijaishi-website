(function(){
'use strict';
const id='G-750T7BNLH4',key='pj-analytics-consent-v1',allowed=['about','apps','prazinvest','sharehub','breaktime','career','contact','hobbies'];
let loaded=false,choice='';try{choice=localStorage.getItem(key)||''}catch(e){}
function page(){if(!loaded||choice!=='yes')return;const hash=location.hash.slice(1);const path=location.pathname;gtag('event','page_view',{page_location:location.origin+path+(allowed.includes(hash)&&(/^\/(index\.html)?$/.test(path))?'#'+hash:''),page_title:document.title,page_referrer:''});}
function start(){if(loaded)return;loaded=true;window['ga-disable-'+id]=false;window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments)};gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});gtag('js',new Date());gtag('config',id,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:location.origin+location.pathname,page_referrer:''});const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+id;document.head.append(s);page();}
const events=['app_open','match_complete','challenge_start','challenge_share','calculator_used','pack_request','sponsor_interest','sample_print'];
window.pjEvent=function(event){
 if(loaded && choice==='yes' && events.includes(event)) gtag('event',event,{page_location:location.origin+location.pathname,page_referrer:''});
};
document.addEventListener('click',e=>{
 const link=e.target.closest('[data-metric]');
 if(link) window.pjEvent(link.dataset.metric);
 const anchor=e.target.closest('a[href]');
 if(anchor&&e.isTrusted&&loaded&&choice==='yes'){
  const target=new URL(anchor.href,location.origin);
  const match=target.origin===location.origin&&target.pathname.match(/^\/apps\/([a-z0-9-]+)\/(?:index\.html)?$/);
  const allowedApps=['prazinvest','ipo-checker','portfolio','global-portfolio','global-markets','gully-cricket','gully-cricket-3d','nepse-calculator','ipo-calculator','broker-commission','capital-gains','sip-calculator','loan-emi','nepali-date','nepal-time','remittance','live-scores','prazbot'];
  if(match&&allowedApps.includes(match[1]))gtag('event','app_open',{app_name:match[1],page_location:location.origin+location.pathname,page_referrer:''});
 }
});
if(/^\/apps\/(nepse-calculator|remittance|nepal-time)\//.test(location.pathname)){
 document.addEventListener('change',e=>{
  if(e.isTrusted && e.target.matches('input,select')) window.pjEvent('calculator_used');
 },{once:true});
}
function set(v){choice=v;try{localStorage.setItem(key,v)}catch(e){}if(v==='yes'){window['ga-disable-'+id]=false;if(loaded){gtag('consent','update',{analytics_storage:'granted'});page()}else start()}else{window['ga-disable-'+id]=true;if(loaded)gtag('consent','update',{analytics_storage:'denied'});document.cookie.split(';').forEach(c=>{const n=c.split('=')[0].trim();if(/^_ga($|_)/.test(n)){document.cookie=n+'=; Max-Age=0; path=/';document.cookie=n+'=; Max-Age=0; path=/; domain=.prajapatijaishi.com.np'}})}panel.hidden=true;toggle.hidden=false;}
const panel=document.createElement('aside');panel.setAttribute('aria-label','Analytics preferences');panel.style.cssText='position:fixed;bottom:12px;left:12px;right:12px;max-width:420px;z-index:2147483000;background:#fff;color:#182238;border:1px solid #bcc6d4;border-radius:12px;padding:14px;box-shadow:0 4px 20px #0003;font:14px/1.5 system-ui;';panel.innerHTML='<p style="margin:0 0 10px">Allow optional Google Analytics to help improve this website? <a style="color:#174a9c" href="/privacy/">Privacy policy</a></p>';function button(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='font:inherit;min-height:44px;padding:8px 12px;margin:4px;border:1px solid #63728a;border-radius:8px;background:#fff;color:#182238;cursor:pointer';b.onclick=fn;return b}panel.append(button('Allow analytics',()=>set('yes')),button('Decline',()=>set('no')));const toggle=button('Analytics preferences',()=>{panel.hidden=false;toggle.hidden=true});toggle.style.cssText+=';position:fixed;bottom:8px;right:8px;z-index:2147482999;font-size:12px;min-height:36px';toggle.id='pj-analytics-toggle';if(document.getElementById('home')?.classList.contains('stage')){toggle.textContent='⚙';toggle.setAttribute('aria-label','Analytics preferences');toggle.title='Analytics preferences';}const footer=document.querySelector('footer');if(footer){toggle.textContent='Analytics preferences';toggle.style.cssText='font:inherit;font-size:12px;background:transparent;color:inherit;border:0;text-decoration:underline;cursor:pointer;min-height:44px;padding:8px 0';toggle.id='pj-analytics-footer';const row=document.createElement('div');row.style.cssText='flex:0 0 100%';row.append(toggle);(footer.querySelector('.wrap')||footer).append(row);/* its own line, level with the footer's text */document.body.append(panel);}else{document.body.append(panel,toggle);}panel.hidden=!!choice;toggle.hidden=!choice;if(choice==='yes')start();window.addEventListener('hashchange',()=>{if(allowed.includes(location.hash.slice(1))||!location.hash)page()});
})();