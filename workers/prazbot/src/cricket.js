// Casual, opt-in rankings. The client reports match totals, never player profiles.
const origins = new Set(['https://prajapatijaishi.com.np','https://www.prajapatijaishi.com.np','https://prajapati-jaishi.github.io']);
export async function cricket(request, env) {
  const origin = request.headers.get('Origin');
  const headers = {
    'Access-Control-Allow-Origin': origins.has(origin) ? origin : 'https://prajapatijaishi.com.np',
    'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers':'Content-Type',
    'Cache-Control':'no-store', Vary:'Origin'
  };
  const reply = (data,status=200) => Response.json(data,{status,headers});
  if (origin && !origins.has(origin)) return reply({error:'Forbidden'},403);
  if (request.method==='OPTIONS') return new Response(null,{status:204,headers});
  const day = new Date(Date.now()+345*60000).toISOString().slice(0,10);
  const target = 10+Math.floor(Date.parse(day)/86400000)%7;
  const prefix = 'cricket:v1:'+day+':';
  try {
    if (request.method==='GET') {
      // Keys sort best-first, so readers never have to fetch the whole day's scores.
      const {keys} = await env.LIVE.list({prefix,limit:100});
      const rows=[], seen=new Set();
      for (const {metadata:m} of keys) {
        if (!m || seen.has(m.alias)) continue;
        seen.add(m.alias);
        rows.push(m);
        if (rows.length===10) break;
      }
      return reply({day,target,rows});
    }
    if (request.method!=='POST') return reply({error:'Method'},405);
    if (!origins.has(origin)) return reply({error:'Origin'},403);
    const size=Number(request.headers.get('Content-Length'));
    if (!(size>0 && size<=256) || request.headers.get('Content-Type')!=='application/json')
      return reply({error:'Expected a small JSON score'},400);
    const data=await request.json().catch(()=>null);
    if (!data || data.day!==day) return reply({error:'New challenge available'},409);
    const {runs,wickets,balls,alias}=data;
    const win=runs>=target;
    if (typeof alias!=='string'||!/^[A-F0-9]{8}$/.test(alias)||
      ![runs,wickets,balls].every(Number.isInteger)||balls<0||balls>6||
      wickets<0||wickets>Math.min(2,balls)||runs<0||runs>target+5||
      (win && wickets===2)||(!win && balls<6 && wickets<2))
      return reply({error:'Invalid result'},400);
    const ip=request.headers.get('CF-Connecting-IP')||'unknown';
    if (!(await env.PER_VISITOR.limit({key:'cricket:'+ip})).success ||
        !(await env.SITE_WIDE.limit({key:'cricket'})).success)
      return reply({error:'Try again later'},429);
    const rank=win?'0'+balls:'1'+String(99-runs);
    const key=prefix+rank+wickets+':'+alias;
    const metadata={alias,runs,wickets,balls};
    await env.LIVE.put(key,'1',{expirationTtl:86400,metadata});
    return reply({day,posted:metadata},201);
  } catch {
    return reply({error:'Rankings temporarily unavailable'},503);
  }
}
