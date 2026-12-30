// Break time (#breaktime on the home page): scores, popular videos and channels on one screen.
(function(){
  var API='https://prazbot.prajapatijaishi.workers.dev/',FEED=API+'reels',ACCOUNT='https://api.prajapatijaishi.com.np/v1/';
  // Channels shown on the page. live:true opens the current stream, otherwise the newest uploads play.
  // The owner can add more from the page itself (kept on the server).
  var CH=[
    {n:'Kantipur TV HD',id:'UC3yDoaqQzOd1bNP74ZrGPTA',t:'Nepali news and TV, live',live:true},
    {n:'Lofi Girl',id:'UCSJ4gkVC6NrvII8umztf0Ow',t:'Relaxing music, live',live:true},
    {n:'ICC',id:'UCt2JXOLNxqry7B_4rRZME3Q',t:'Cricket, latest videos'},
    {n:'NASA',id:'UCLA_DiR1FfKNvjuUpBHmylQ',t:'Space, latest videos'}
  ];
  var KIDS=[['1ZfWgweHSyI','Kids Hero Team: Complete Movie'],['RIfDc-cG76w','Part 1: The Team Assembles'],['i60FIL7F2fs','Part 2: Balloon Rescue'],['tgryGzia0kA','Part 3: Festival Parade'],['jj693trDyC0','Part 4: Flower Bridge'],['sLPusTE1qp0','Part 5: Temple Steps'],['z_Q4QOdlZ-k','Part 6: Final Sky Lantern']]
    .map(function(x){return{k:'video',v:x[0],tall:true,n:x[1],c:'Kids Hero Team'}});
  // Each tab shows one or more topics from the server, mixed one by one.
  var TABS={all:['nepal','cricket','shares','football','ai','funny'],sports:['cricket','football'],money:['shares','ai'],fun:['funny']};
  var YT='https://www.youtube.com/',NC='https://www.youtube-nocookie.com/embed/';
  var $=function(i){return document.getElementById(i)};
  var player=$('btPlayer'),msg=$('btMsg');
  function get(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
  function put(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return'&#'+c.charCodeAt(0)+';'})}
  function json(r){if(!r.ok)throw Error(r.status);return r.json()}
  function fmt(n){return n>=1e6?(n/1e6).toFixed(1).replace(/\.0$/,'')+'M':n>=1e3?Math.round(n/1e3)+'K':String(n)}
  function ago(d){var h=(Date.now()-Date.parse(d))/36e5,n;if(!(h>=0))return'';if(h<1)return'just now';if(h<24){n=Math.floor(h);return n+(n>1?' hours ago':' hour ago')}n=Math.floor(h/24);if(n>59)return Math.floor(n/30)+' months ago';return n+(n>1?' days ago':' day ago')}

  // Turn a pasted YouTube link into something we can embed.
  function parse(u){
    var m,s=String(u).trim();
    if(/^@[\w.-]+$/.test(s))return{k:'handle',u:'https://www.youtube.com/'+s};
    if(!/^https?:\/\//i.test(s))s='https://'+s;
    try{var x=new URL(s)}catch(e){return null}
    var h=x.hostname.replace(/^(www|m|music|web)\./,'');
    if(h==='tiktok.com'){if((m=x.pathname.match(/\/(?:video|v1)\/(\d{8,25})/)))return{k:'tiktok',v:m[1],u:'https://www.tiktok.com'+x.pathname,tall:true};return{bad:'tiktok'}}
    if(h==='vm.tiktok.com'||h==='vt.tiktok.com')return{bad:'tiktok'};
    if(h==='facebook.com'||h==='fb.watch'){if(h==='fb.watch'||/\/(videos|reel|watch|share\/[rv])\b/.test(x.pathname)||x.searchParams.get('v'))return{k:'fb',u:x.href,tall:/\/(reel|share\/r)\b/.test(x.pathname)};return null}
    if(h!=='youtube.com'&&h!=='youtu.be'&&h!=='youtube-nocookie.com')return null;
    var list=x.searchParams.get('list'),v=x.searchParams.get('v');
    if(h==='youtu.be')v=x.pathname.slice(1).split('/')[0];
    if((m=x.pathname.match(/^\/(shorts|live|embed)\/([\w-]{11})/))){v=m[2];if(m[1]==='shorts')return{k:'video',v:v,tall:true}}
    if(v&&/^[\w-]{11}$/.test(v))return{k:'video',v:v};
    if(list&&/^[\w-]+$/.test(list))return{k:'list',list:list};
    if((m=x.pathname.match(/^\/channel\/(UC[\w-]{22})/)))return{k:'live',id:m[1]};
    if((m=x.pathname.match(/^\/@[\w.-]+/)))return{k:'handle',u:'https://www.youtube.com'+m[0]};
    return null;
  }
  function src(it){
    if(it.k==='handle'||it.k==='link')return{e:'',w:it.u};
    if(it.k==='live')return{e:YT+'embed/live_stream?channel='+it.id+'&autoplay=1&playsinline=1',w:YT+'channel/'+it.id+'/live'};
    if(it.k==='latest')return{e:NC+'videoseries?list=UU'+it.id.slice(2)+'&autoplay=1&playsinline=1',w:YT+'channel/'+it.id+'/videos'};
    if(it.k==='shorts')return{e:NC+'videoseries?list=UUSH'+it.id.slice(2)+'&autoplay=1&playsinline=1',w:YT+'channel/'+it.id+'/shorts'};
    if(it.k==='tiktok')return{e:'https://www.tiktok.com/player/v1/'+it.v+'?autoplay=1&loop=1&rel=0',w:it.u};
    if(it.k==='fb')return{e:'https://www.facebook.com/plugins/video.php?href='+encodeURIComponent(it.u)+'&show_text=false&autoplay=true',w:it.u};
    if(it.k==='list')return{e:NC+'videoseries?list='+it.list+'&autoplay=1&playsinline=1',w:YT+'playlist?list='+it.list};
    return{e:NC+it.v+'?autoplay=1&playsinline=1&rel=0',w:it.tall?YT+'shorts/'+it.v:YT+'watch?v='+it.v};
  }
  // Share links go through watch.prajapatijaishi.com.np, which gives link previews the video's own picture
  // and title, then forwards people to /watch/ on this site.
  var SITE='https://watch.prajapatijaishi.com.np/';
  function shareLink(it,name){
    var q;
    if(it.k==='video')q='y='+it.v+(it.tall?'&s=1':'');
    else if(it.k==='tiktok')q='t='+it.v;
    else if(it.k==='fb')q='f='+encodeURIComponent(it.u);
    else if(it.k==='live')q='c='+it.id;
    else return null;
    name=String(name||'').replace(/^Your link$/,'').trim();
    return SITE+'?'+q+(name?'&n='+encodeURIComponent(name.slice(0,90)):'');
  }
  function share(link,name,out){
    if(!link)return;
    if(navigator.share)return navigator.share({title:name||'Watch this',url:link}).catch(function(){});
    if(navigator.clipboard)navigator.clipboard.writeText(link).then(function(){out.textContent='Share link copied: '+link},function(){out.textContent=link});
    else out.textContent=link;
  }
  // ---- Player
  var cur=null;
  function play(it){
    if(it.k==='handle'){window.open(it.u,'_blank','noopener');msg.textContent='Opened the channel on YouTube. Paste a video link to watch here.';return}
    halt();cur=it;var s=src(it);
    player.classList.toggle('tall',!!it.tall);
    player.innerHTML='<iframe src="'+esc(s.e)+'" title="'+esc(it.n)+'" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    $('btNow').textContent=it.n;$('btAlt').hidden=it.k!=='live';$('btShare').hidden=!shareLink(it);
    var o=$('btOpen');o.href=s.w;o.textContent=it.k==='tiktok'?'Open on TikTok':it.k==='fb'?'Open on Facebook':'Open on YouTube';
    saveLabel();$('btStage').hidden=false;$('btStage').scrollIntoView({block:'start'});
  }
  function halt(){closeReels();cur=null;player.innerHTML='';$('btStage').hidden=true}
  window.breakStop=halt;
  $('btClose').addEventListener('click',halt);
  $('btAlt').addEventListener('click',function(){play({k:'latest',id:cur.id,n:cur.n+': latest videos'})});
  $('btShare').addEventListener('click',function(){var b=this;share(shareLink(cur,cur.n),cur.n,{set textContent(v){if(/^Share link copied/.test(v)){b.textContent='Link copied';setTimeout(function(){b.textContent='Share'},1600)}else $('btNow').textContent=v}})});

  // ---- Popular videos: ranked on the server by views per hour from official channels
  var topics=null,got=0,failed=false,loading=false,tab='all',shown=7,list=[],reelList=[];
  function videos(){
    var t=topics||{},keys=TABS[tab],out=[],seen={},max=Math.max.apply(null,keys.map(function(k){return(t[k]||[]).length}));
    for(var i=0;i<max;i++)keys.forEach(function(k){var v=(t[k]||[])[i];if(v&&!seen[v.id]){seen[v.id]=1;out.push({k:'video',v:v.id,tall:v.short!==false,n:v.title,c:v.channel,views:v.views,at:v.published})}});
    // A normal wide video makes the best lead picture, if it is from the last 3 days.
    var w=out.findIndex(function(v){return!v.tall&&Date.now()-Date.parse(v.at)<2592e5});if(w>0)out.unshift(out.splice(w,1)[0]);
    return out;
  }
  function meta(v){return[v.c,ago(v.at),v.views?fmt(v.views)+' views':'',v.tall?'Short':''].filter(Boolean).join(' · ')}
  function drawVideos(){
    var box=$('btVideos');list=videos();
    if(!list.length)box.innerHTML=failed?'<p class="bt-empty">Videos could not load. <button type="button" class="bt-row" data-retry><b>Try again</b></button></p>':'<p class="bt-empty">'+(topics?'No videos here right now.':'Loading videos…')+'</p>';
    else box.innerHTML=list.slice(0,shown).map(function(v,i){return'<button type="button" class="bt-v'+(i?'':' lead')+'" data-v="'+i+'"><img alt="" '+(i>3?'loading="lazy" ':'')+'src="https://i.ytimg.com/vi/'+esc(v.v)+'/'+(i?'mqdefault':'hqdefault')+'.jpg"><span><b>'+esc(v.n)+'</b><small>'+esc(meta(v))+'</small></span></button>'}).join('');
    $('btMore').hidden=list.length<=shown;$('btSwipe').hidden=!list.some(function(v){return v.tall});
  }
  function loadVideos(){
    if(topics&&Date.now()-got<9e5||loading)return;loading=true; // asked again after 15 minutes
    failed=false;
    fetch(FEED).then(json).then(function(d){topics=d.topics||{};got=Date.now()}).catch(function(){failed=true}).then(function(){loading=false;drawVideos()});
  }
  function watch(it,from){
    if(it.k==='video'&&it.tall){reelList=from.filter(function(v){return v.tall&&v.k==='video'});openReels(reelList.indexOf(it))}else play(it);
  }
  $('btVideos').addEventListener('click',function(e){
    if(e.target.closest('[data-retry]')){loadVideos();drawVideos();return}
    var b=e.target.closest('[data-v]');if(b)watch(list[+b.dataset.v],list);
  });
  $('btTabs').addEventListener('click',function(e){
    var b=e.target.closest('button');if(!b)return;tab=b.dataset.t;shown=7;
    this.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',String(x===b))});drawVideos();
  });
  $('btMore').addEventListener('click',function(){var n=shown;shown+=8;drawVideos();var next=$('btVideos').querySelector('[data-v="'+n+'"]');if(next)next.focus({preventScroll:true})});
  $('btSwipe').addEventListener('click',function(){watch(list.find(function(v){return v.tall}),list)});

  // ---- Scores: ESPN's public feed, same source as the Live scores app.
  // Cricket and football are separate lists. In each: Nepal first, then other national teams, then live matches. Two per tournament come first, the rest follow on later pages.
  var NATIONS=/^(afghanistan|argentina|australia|bangladesh|belgium|brazil|croatia|england|france|germany|india|ireland|italy|morocco|netherlands|new zealand|pakistan|portugal|scotland|south africa|spain|sri lanka|united states|usa|uruguay|west indies|zimbabwe)( women)?$/i;
  var games={},failed={},timer=0,PER=5,SHOWN=5,scorePage=0,sport=get('pj-break-sport','cricket')==='soccer'?'soccer':'cricket',scoresOff=get('pj-break-scores',1)===0;
  function state(e){return e.status||(e.fullStatus&&e.fullStatus.type&&e.fullStatus.type.state)||'pre'}
  function nepal(e){return(e.competitors||[]).some(function(c){return/nepal/i.test(c.displayName+' '+(c.location||''))})}
  function national(e){var c=e.competitors||[];return c.length>1&&c.every(function(t){return NATIONS.test(t.displayName)})}
  function off(e){return/cancell?ed|postponed|abandoned/i.test([e.summary,((e.fullStatus||{}).type||{}).detail].join(' '))}
  function matches(d){
    var out=[],leagues=(((d.sports||[])[0])||{}).leagues||[];
    leagues.forEach(function(l){(l.events||[]).forEach(function(e){
      if(off(e))return;var s=state(e),gap=Math.abs(Date.parse(e.date)-Date.now())/36e5;
      out.push({e:e,s:s,l:l.shortName||l.name,o:(nepal(e)?0:national(e)?1000:2000)+(s==='in'?0:100+Math.min(gap,800))});
    })});
    var n={};return out.sort(function(a,b){return a.o-b.o}).map(function(m){n[m.l]=(n[m.l]||0)+1;if(n[m.l]>2&&!nepal(m.e))m.o+=5000;return m});
  }
  function drawScores(){
    var all=games[sport]||[],pages=Math.ceil(all.length/PER);
    scorePage=Math.min(scorePage,Math.max(0,pages-1));
    var pick=all.slice(scorePage*PER,scorePage*PER+PER),nav=$('btPages'),h='';
    // One line, however many pages there are: back, up to five numbers around this page, next.
    var first=Math.max(0,Math.min(scorePage-2,pages-SHOWN));
    function step(to,label,sign){return'<button type="button" data-p="'+to+'" data-k="'+label+'" aria-label="'+label+' page"'+(to<0||to>=pages?' disabled':'')+'>'+sign+'</button>'}
    for(var i=first;i<Math.min(pages,first+SHOWN);i++)h+='<button type="button" data-p="'+i+'" data-k="'+i+'" aria-label="Page '+(i+1)+' of '+pages+'"'+(i===scorePage?' aria-current="page"':'')+'>'+(i+1)+'</button>';
    h=step(scorePage-1,'Previous','‹')+h+step(scorePage+1,'Next','›');
    $('btSports').querySelectorAll('button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.s===sport))});
    nav.hidden=pages<2;if(nav.innerHTML!==h)nav.innerHTML=h;
    $('btScores').innerHTML=pick.map(function(m){
      var e=m.e,fs=e.fullStatus||{},sum=m.s==='pre'?'':fs.longSummary||(fs.type&&fs.type.detail)||e.summary||'';
      if(/^Match scheduled/.test(sum))sum='';
      var when=m.s==='in'?'Live':m.s==='post'?'Result':new Date(e.date).toLocaleString([],{weekday:'short',hour:'numeric',minute:'2-digit'});
      return'<div class="bt-m"><small><span>'+esc(m.l)+'</span><span class="st '+esc(m.s)+'">'+esc(when)+'</span></small>'+
        (e.competitors||[]).slice().sort(function(a,b){return(a.order||0)-(b.order||0)}).map(function(t){return'<div class="bt-t'+(t.winner?' w':'')+'"><span>'+esc(t.displayName)+'</span><span>'+esc(m.s==='pre'?'':t.score)+'</span></div>'}).join('')+
        (sum?'<p>'+esc(sum)+'</p>':'')+'</div>'}).join('')||'<p class="bt-empty">'+(failed[sport]?'Scores could not load right now.':!games[sport]?'Loading scores…':'No '+(sport==='soccer'?'football':'cricket')+' matches right now.')+'</p>';
  }
  function loadScores(){
    clearTimeout(timer);if(!isOpen()||document.hidden||scoresOff)return;
    Promise.all(['cricket','soccer'].map(function(s){
      return fetch('https://site.web.api.espn.com/apis/v2/scoreboard/header?sport='+s+'&lang=en&region=us').then(json).then(function(d){games[s]=matches(d);failed[s]=false}).catch(function(){failed[s]=!games[s]});
    })).then(function(){drawScores();clearTimeout(timer);timer=setTimeout(loadScores,60000)});
  }

  function showScores(){$('btScoresBox').hidden=scoresOff;var b=$('btScoresToggle');b.textContent=scoresOff?'Show':'Hide';b.setAttribute('aria-expanded',String(!scoresOff))}
  $('btScoresToggle').addEventListener('click',function(){scoresOff=!scoresOff;put('pj-break-scores',scoresOff?0:1);showScores();loadScores()});
  $('btPages').addEventListener('click',function(e){var b=e.target.closest('[data-p]');if(!b)return;scorePage=+b.dataset.p;drawScores();var nav=$('btPages');(nav.querySelector('[data-k="'+b.dataset.k+'"]:not([disabled])')||nav.querySelector('[aria-current]')).focus({preventScroll:true})});
  $('btSports').addEventListener('click',function(e){var b=e.target.closest('[data-s]');if(!b)return;sport=b.dataset.s;scorePage=0;put('pj-break-sport',sport);drawScores()});
  // The Live scores app opens on the same sport.
  $('btFull').addEventListener('click',function(){var s=get('pj-scores',{})||{};s.sport=sport;put('pj-scores',s)});
  showScores();

  // ---- Channels, and videos saved on this device or by the owner for everyone
  var extra=[],shared=[],chan=[],saved=[],owner=null;
  function row(attr,i,title,sub,rm){var b='<button type="button" class="bt-row" '+attr+'="'+i+'"><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></button>';return rm?'<div class="bt-pair">'+b+'<button type="button" class="rm" data-rm="'+i+'" aria-label="Remove '+esc(title)+'">×</button></div>':b}
  function drawChannels(){
    chan=extra.map(function(c){return{n:c.name||'YouTube channel',id:c.id,t:'Live',live:true,own:true}}).concat(CH.filter(function(c){return!extra.some(function(x){return x.id===c.id})}));
    $('btChannels').innerHTML=chan.map(function(c,i){return row('data-c',i,c.n,c.t,c.own&&owner)}).join('')+row('data-kids',0,'Kids Hero Team','Nepali superhero movie and 6 parts');
  }
  var FAV='pj-break-favorites',LIKES='pj-shorts-likes',liked=get(LIKES,{});if(!liked||typeof liked!=='object'||Array.isArray(liked))liked={};
  function favs(){var v=get(FAV,[]);return Array.isArray(v)?v.filter(function(x){return x&&typeof x.title==='string'&&typeof x.url==='string'&&/^https:\/\//.test(x.url)}):[]}
  function reelKey(it){return it.k+':'+(it.v||it.id||src(it).w)}
  function drawSaved(){
    saved=shared.map(function(it){return{it:it,n:it.n,sub:'Picked by Prajapati',sid:it.sid}})
      .concat(favs().map(function(f){var it=parse(f.url);return it&&!it.bad?{it:Object.assign(it,{n:f.title}),n:f.title,sub:'Saved on this device',url:f.url}:null}))
      .concat(Object.keys(liked).map(function(k){var it=liked[k];return it&&it.k?{it:it,n:it.n||'Video',sub:it.c||'Liked on this device',like:k}:null})).filter(Boolean);
    $('btSaved').hidden=!saved.length;
    $('btSavedList').innerHTML=saved.map(function(x,i){return row('data-s',i,x.n,x.sub,!x.sid||owner)}).join('');
  }
  function saveLabel(){if(!cur)return;var w=src(cur).w,on=favs().some(function(x){return x.url===w});$('btSave').textContent=on?'Saved':'Save';$('btSave').setAttribute('aria-pressed',String(on))}
  $('btSave').addEventListener('click',function(){var w=src(cur).w,f=favs(),rest=f.filter(function(x){return x.url!==w});if(rest.length===f.length)rest=[{title:cur.n,url:w}].concat(f).slice(0,20);put(FAV,rest);saveLabel();drawSaved()});
  $('btChannels').addEventListener('click',function(e){
    var r=e.target.closest('[data-rm]'),b=e.target.closest('[data-c]');
    if(r)return send('live',{action:'remove',id:chan[+r.dataset.rm].id},'Channel removed.');
    if(e.target.closest('[data-kids]'))return watch(KIDS[0],KIDS);
    if(b){var c=chan[+b.dataset.c];play({k:c.live?'live':'latest',id:c.id,n:c.n})}
  });
  $('btSavedList').addEventListener('click',function(e){
    var r=e.target.closest('[data-rm]'),b=e.target.closest('[data-s]'),x;
    if(b){x=saved[+b.dataset.s];return watch(x.it,[x.it])}
    if(!r)return;x=saved[+r.dataset.rm];
    if(x.sid)return send('saved',{action:'remove',sid:x.sid},'Removed for everyone.');
    if(x.like){delete liked[x.like];put(LIKES,liked)}else put(FAV,favs().filter(function(f){return f.url!==x.url}));
    drawSaved();saveLabel();
  });
  function loadLists(){
    fetch(API+'live').then(json).then(function(d){extra=d.channels||[];drawChannels()}).catch(function(){});
    fetch(API+'saved').then(json).then(function(d){shared=d.items||[];drawSaved()}).catch(function(){});
  }

  // ---- Paste a link. Only the owner's signed-in admin account can add things for every visitor; the server checks it.
  function admin(){
    if(!get('pj-signed-in',0)){owner=null;ownerTools();return}
    fetch(ACCOUNT+'me',{credentials:'include',cache:'no-store'}).then(json).then(function(d){owner=d.admin===true?d.user.id:null}).catch(function(){owner=null}).then(ownerTools);
  }
  function ownerTools(){$('btOwner').hidden=!owner;drawChannels();drawSaved()}
  function send(path,body,done){
    document.querySelector('.bt-add').open=true;msg.textContent='Saving…';
    fetch(ACCOUNT+'break-time/'+path,{method:'POST',credentials:'include',cache:'no-store',headers:{'Content-Type':'application/json','X-Expected-Owner':owner},body:JSON.stringify(body)}).then(function(r){return r.json().then(function(d){
      if(!r.ok){msg.textContent=[401,403,412].indexOf(r.status)>-1?'Please sign in again with your admin account.':r.status===429?'Too many tries. Wait a minute and try again.':r.status===400&&d.error||'Something went wrong. Try again.';return}
      if(path==='live')extra=d.channels||[];else shared=d.items||[];
      if(body.action==='add')$('btUrl').value=$('btName').value='';
      msg.textContent=done;drawChannels();drawSaved();
    })}).catch(function(){msg.textContent='Could not reach the server. Try again.'});
  }
  function fromBox(){
    var it=parse($('btUrl').value);msg.textContent='';
    if(it&&!it.bad){it.n=$('btName').value.trim()||'Your video';return it}
    msg.textContent=it?'For TikTok, open the video in a browser and copy the full tiktok.com/@name/video/… address.':'Paste a YouTube, TikTok or Facebook video link.';return null;
  }
  $('btForm').addEventListener('submit',function(e){e.preventDefault();var it=fromBox();if(it)play(it)});
  $('btKeep').addEventListener('click',function(){var it=fromBox();if(it)send('saved',{action:'add',item:it},'Saved for everyone.')});
  $('btAddCh').addEventListener('click',function(){var u=$('btUrl').value.trim();if(u)send('live',{action:'add',url:u},'Channel added for everyone.');else msg.textContent='Paste the channel link first, like youtube.com/@ICC.'});
  $('btLink').addEventListener('click',function(){
    var it=fromBox();if(!it)return;var n=$('btName').value.trim(),l=shareLink(it,n);
    if(!l){msg.textContent='Share links work for single videos, Shorts and live channels.';return}
    msg.innerHTML='Your link: <a href="'+esc(l)+'" target="_blank" rel="noopener">'+esc(l)+'</a>';share(l,n,msg);
  });

  // Full-screen swipe viewer. One YouTube player sits under a transparent, swipeable track and switches
  // videos as you swipe, so once you start the first one with sound the next ones keep their sound.
  // TikTok and Facebook reels get their own player inside their slide.
  var view=null,io=null,yt=null,ytReady=false,heard=false,curReel=-1,wantVid=null;
  function ytApi(cb){
    if(window.YT&&window.YT.Player)return cb();
    var prev=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=function(){if(prev)prev();cb()};
    if(!document.getElementById('yt-api')){var sc=document.createElement('script');sc.id='yt-api';sc.src='https://www.youtube.com/iframe_api';document.head.appendChild(sc)}
  }
  function isYT(it){return it&&it.k==='video'}
  // Sound follows the earlier video: if it was on, the next one plays with sound; if off, it stays off.
  var muted=null;
  function keepSound(){if(!ytReady||muted===null)return;if(muted&&!yt.isMuted())yt.mute();else if(!muted&&yt.isMuted())yt.unMute()}
  function sndIcon(){var b=view&&view.querySelector('[data-snd]');if(b&&ytReady){var m=yt.isMuted();b.textContent=m?'🔇':'🔊';b.setAttribute('aria-label',m?'Turn sound on':'Turn sound off')}}
  function showReel(i){
    if(!view||i===curReel)return;curReel=i;var it=reelList[i];var like=view.querySelector('[data-like]');if(like){like.textContent=liked[reelKey(it)]?'♥':'♡';like.setAttribute('aria-pressed',String(!!liked[reelKey(it)]))}
    view.querySelectorAll('.bk-slide .bk-frame').forEach(function(f){if(+f.parentNode.dataset.i!==i&&f.firstChild)f.innerHTML=''});
    var box=view.querySelector('.bk-yt');
    if(isYT(it)){
      box.hidden=false;view.querySelector('.bk-yt .bg').style.backgroundImage='url(https://i.ytimg.com/vi/'+it.v+'/hqdefault.jpg)';
      if(ytReady){muted=yt.isMuted();yt.loadVideoById(it.v)}else wantVid=it.v;
    }else{
      box.hidden=true;if(ytReady)yt.pauseVideo();
      var f=view.querySelector('.bk-slide[data-i="'+i+'"] .bk-frame');
      if(f&&!f.firstChild)f.innerHTML='<iframe src="'+esc(src(it).e)+'" title="'+esc(it.n)+'" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    }
  }
  function go(d){var tr=view&&view.querySelector('.bk-track');if(!tr)return;if(d>0&&curReel>=reelList.length-1){var tip=view.querySelector('.bk-tip');tip.textContent='That was the last one.';tip.classList.remove('off');return}tr.scrollBy({top:d*tr.clientHeight,behavior:'smooth'})}
  function slideMarkup(it,i){return '<section class="bk-slide'+(isYT(it)?' yt':'')+'" data-i="'+i+'"><div class="bk-frame"></div><div class="bk-meta"><b>'+esc(it.n)+'</b><small>'+esc(it.c||it.t||'')+' · <a href="'+esc(src(it).w)+'" target="_blank" rel="noopener">Open</a> · <a href="'+esc(shareLink(it,it.n)||'#')+'" class="bk-sh" data-i="'+i+'">Share</a></small></div></section>'}
  function openReels(start){
    halt();if(!reelList.length)return;curReel=-1;heard=false;muted=null;ytReady=false;wantVid=null;
    view=document.createElement('div');view.className='bk-view';view.setAttribute('role','dialog');view.setAttribute('aria-label','Shorts');
    view.innerHTML='<div class="bk-yt"><div class="bg"></div><div id="bkYT"></div></div>'+
      '<button type="button" class="bk-x" aria-label="Close">✕</button>'+
      '<div class="bk-nav"><button type="button" data-go="-1" aria-label="Previous">▲</button><button type="button" data-like aria-label="Like video" aria-pressed="false">♡</button><button type="button" data-snd aria-label="Sound">🔊</button><button type="button" data-go="1" aria-label="Next">▼</button></div>'+
      '<div class="bk-track pre">'+reelList.map(slideMarkup).join('')+'</div><p class="bk-tip">Tap ▶ to start with sound, then swipe up for the next one</p>';
    document.body.appendChild(view);document.documentElement.style.overflow='hidden';
    var track=view.querySelector('.bk-track');
    var first=reelList[start];
    ytApi(function(){
      if(!view)return;
      yt=new window.YT.Player('bkYT',{host:'https://www.youtube-nocookie.com',videoId:isYT(first)?first.v:(wantVid||''),
        playerVars:{autoplay:1,playsinline:1,rel:0,loop:1,modestbranding:1},
        events:{onReady:function(){ytReady=true;var it=reelList[curReel];if(isYT(it)&&yt.getVideoData().video_id!==it.v)yt.loadVideoById(it.v);else if(isYT(it))yt.playVideo()},
          onStateChange:function(e){
            if(e.data===window.YT.PlayerState.PLAYING){keepSound();sndIcon()}
            if(e.data===window.YT.PlayerState.PLAYING&&!heard){heard=true;track.classList.remove('pre');var t=view&&view.querySelector('.bk-tip');if(t){t.textContent='Swipe up for the next one';setTimeout(function(){t.classList.add('off')},2500)}}
            if(e.data===window.YT.PlayerState.ENDED)go(1);
          }}});
    });
    io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting&&en.intersectionRatio>.6)showReel(+en.target.dataset.i)})},{root:track,threshold:[.6]});
    track.querySelectorAll('.bk-slide').forEach(function(sl){io.observe(sl)});
    track.children[start].scrollIntoView({block:'start'});showReel(start);
    view.querySelector('.bk-x').addEventListener('click',closeReels);
    view.querySelector('.bk-nav').addEventListener('click',function(e){if(e.target.closest('[data-like]')){var it=reelList[curReel];if(!it)return;var k=reelKey(it),b=e.target.closest('[data-like]');if(liked[k])delete liked[k];else liked[k]=it;put(LIKES,liked);b.textContent=liked[k]?'♥':'♡';b.setAttribute('aria-pressed',String(!!liked[k]));return}if(e.target.closest('[data-snd]')&&ytReady){if(yt.isMuted())yt.unMute();else yt.mute();muted=yt.isMuted();setTimeout(sndIcon,50);return}var b=e.target.closest('[data-go]');if(b)go(+b.dataset.go)});
    track.addEventListener('click',function(e){
      var a=e.target.closest('.bk-sh');
      if(a){e.preventDefault();var it=reelList[+a.dataset.i];share(shareLink(it,it.n),it.n,{set textContent(v){a.textContent='Link copied'}});return}
      if(e.target.closest('a'))return;
      // Tap on a YouTube reel: pause or play, like Reels.
      if(ytReady&&isYT(reelList[curReel])){var st=yt.getPlayerState();if(st===window.YT.PlayerState.PLAYING)yt.pauseVideo();else yt.playVideo()}
    });
  }
  function closeReels(){if(!view)return;io.disconnect();try{yt&&yt.destroy()}catch(e){}yt=null;ytReady=false;view.remove();view=null;document.documentElement.style.overflow='';drawSaved()}
  addEventListener('keydown',function(e){if(!view)return;var tr=view.querySelector('.bk-track');
    if(e.key==='Escape'){e.stopPropagation();closeReels()}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();go(e.key==='ArrowDown'?1:-1)}},true);
  // ---- Load only while this section is open
  var started=false;
  function isOpen(){return location.hash==='#breaktime'}
  function open(){
    if(!isOpen()){clearTimeout(timer);return}
    $('btDate').textContent=new Date().toLocaleDateString([],{weekday:'long',month:'long',day:'numeric'});
    if(!started){started=true;drawChannels();drawSaved();loadLists();admin();document.addEventListener('pj-session',admin);try{localStorage.removeItem('pj-break-pass')}catch(e){}}
    loadVideos();loadScores();
  }
  addEventListener('hashchange',open);document.addEventListener('visibilitychange',function(){if(!document.hidden){loadScores();if(isOpen())loadVideos()}});
  open();
})();
