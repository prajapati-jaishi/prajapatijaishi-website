// Aggregate-only analytics, never individual visitor identifiers.
const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
export function engagement(data){
 const t=data?.totals||{},start=data?.series?.[0]?.day;
 const complete=Boolean(start&&data?.since&&data.since<=start&&Number.isSafeInteger(t.people)&&Number.isSafeInteger(t.fresh)&&t.fresh>=0&&t.people>=t.fresh);
 return {returning:complete?t.people-t.fresh:null,returnRate:complete&&t.people>0?100*(t.people-t.fresh)/t.people:null,
 viewsPerVisit:count(t.visits)>0?count(t.views)/t.visits:null};
}
export function dailyCSV(rows){
 return ['date,unique_visitors,visits,page_views',...rows.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.day)).map(r=>[r.day,count(r.people),count(r.visits),count(r.views)].join(','))].join('\r\n')+'\r\n';
}
