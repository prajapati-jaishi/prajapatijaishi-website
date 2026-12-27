// Original static questions, no network, personal data, external AI, or account requirement.
export const QUESTIONS=[
 ['cricket','How many legal deliveries are in a standard over?',['4','6','8','10'],1,'A standard over consists of six legal balls; wides and no-balls do not count.'],
 ['cricket','A batter hits three fours and one six. How many runs come from those boundaries?',['12','16','18','20'],2,'3 × 4 + 6 = 18.'],
 ['cricket','A team needs 42 runs from 6 overs. What is its required run rate?',['6','7','8','9'],1,'42 divided by 6 is 7 runs per over.'],
 ['cricket','If a team scores 145 and the other team scores 146, how many more runs did the second team score?',['1','2','4','6'],0,'146 − 145 = 1.'],
 ['cricket','A batter has 36 off 24 balls. What is the strike rate?',['66.7','100','125','150'],3,'36 ÷ 24 × 100 = 150.'],
 ['cricket','A bowler concedes 24 runs in 4 overs. What is the economy rate?',['4','5','6','8'],2,'24 ÷ 4 = 6 runs per over.'],
 ['cricket','A team scores 120 in 15 overs. What is its average run rate?',['6','7','8','9'],2,'120 ÷ 15 = 8.'],
 ['cricket','A batter scores 4, 0, 1, 6, 2, 1. What is the total?',['12','13','14','15'],2,'4 + 0 + 1 + 6 + 2 + 1 = 14.'],
 ['logic','Which number comes next: 2, 4, 8, 16?',['18','24','30','32'],3,'Each number is double the previous number.'],
 ['logic','What is 15% of 200?',['15','20','30','40'],2,'200 × 0.15 = 30.'],
 ['logic','A clock shows 9:15. How many minutes until 10:00?',['35','40','45','50'],2,'There are 45 minutes remaining.'],
 ['logic','If five equal items cost NPR 350, what is one item’s cost?',['50','60','70','80'],2,'350 ÷ 5 = 70.'],
 ['logic','Which fraction equals 0.25?',['1/2','1/3','1/4','3/4'],2,'One quarter equals 0.25.'],
 ['logic','A rectangle has sides 8 and 5. What is its area?',['13','26','40','80'],2,'Area = length × width = 40.'],
 ['logic','A 20% discount on NPR 500 saves how much?',['20','50','100','200'],2,'500 × 0.2 = 100.'],
 ['logic','What is the next term: 3, 6, 9, 12?',['13','14','15','18'],2,'The sequence adds three each time.'],
 ['tech','Which SQL clause filters rows before grouping?',['ORDER BY','WHERE','GROUP BY','SELECT'],1,'WHERE filters rows before aggregation.'],
 ['tech','What does a database backup help you do?',['Recover lost data','Increase screen size','Delete all indexes','Change time zones'],0,'Backups support recovery; verify that they can restore.'],
 ['tech','What is the safer way to handle a password?',['Send it in plain text','Reuse everywhere','Store it securely','Put it in public code'],2,'Use secure storage and unique passwords.'],
 ['tech','Which data type is useful for precise money calculations?',['Decimal','Boolean','Image','Character array'],0,'Fixed-point or decimal arithmetic avoids many binary floating-point rounding issues.'],
 ['tech','What does HTTPS protect in transit?',['Network communication','Every fact on a website','All device files','Your battery'],0,'HTTPS encrypts traffic and authenticates the server using certificates.'],
 ['tech','Which SQL function counts rows including null values?',['SUM','COUNT(*)','MIN','LOWER'],1,'COUNT(*) counts rows whether or not their columns contain nulls.'],
 ['tech','What does a CSV normally store?',['Tabular data as text','Video frames','Executable code','Passwords encrypted by default'],0,'CSV represents rows and columns as delimited text. Do not assume its contents are encrypted.'],
 ['tech','Why test a database restore?',['To prove recovery works','To change the browser','To avoid any storage','To make all SQL faster'],0,'A backup is useful only when recovery is feasible.']
];
export const dayKey=(now=new Date())=>new Date(now.getTime()+345*60000).toISOString().slice(0,10);
export function questionsFor(day){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day)))throw Error('Invalid day');
  const n=Math.floor(Date.parse(day)/86400000);
  return ['cricket','logic','tech'].map((category,i)=>{
    const group=QUESTIONS.filter(q=>q[0]===category);
    return group[((n*(i===1?3:i===2?5:1)+i)%group.length+group.length)%group.length];
  });
}
export function readAnswers(raw,day,questions=questionsFor(day)){
  try{const v=JSON.parse(raw);if(v?.day!==day||!Array.isArray(v.answers))return [];
  const out=[];for(const a of v.answers.slice(0,questions.length)){if(!Number.isInteger(a)||a<0||a>=questions[out.length][2].length)break;out.push(a)}return out;}catch{return []}
}
export const scoreAnswers=(answers,questions)=>answers.reduce((score,a,i)=>score+(a===questions[i]?.[3]?1:0),0);
function mount(root){
  const KEY='pj-daily-challenge-v1',day=dayKey(),questions=questionsFor(day);
  let answers=[];try{answers=readAnswers(localStorage.getItem(KEY),day,questions)}catch{}
  const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
  const body=root.querySelector('#daily-body'),status=root.querySelector('#daily-status');
  function render(){
    body.replaceChildren();const i=answers.length;
    status.textContent=day+' · Nepal date · '+i+' of '+questions.length+' answered';
    if(i===questions.length){body.append(el('h4','Your result: '+scoreAnswers(answers,questions)+' / '+questions.length));for(let j=0;j<i;j++){const q=questions[j];body.append(el('p',(answers[j]===q[3]?'Correct: ':'Review: ')+q[1]+' '+q[4]));}body.append(el('p','Come back tomorrow for another set from the question bank.'));return;}
    const q=questions[i];body.append(el('h4',q[1]));const choices=el('div','');choices.className='daily-options';
    q[2].forEach((a,index)=>{const b=el('button',a);b.type='button';b.onclick=()=>{answers.push(index);try{localStorage.setItem(KEY,JSON.stringify({day,answers}))}catch{};render();body.querySelector('h4')?.focus()};choices.append(b)});body.append(choices);body.querySelector('h4').tabIndex=-1;
    if(i>0)body.append(el('p',(answers[i-1]===questions[i-1][3]?'Correct! ':'Not quite. ')+questions[i-1][4]));
  }
  render();
}
if(typeof document!=='undefined'){const root=document.getElementById('daily-challenge');if(root)mount(root)}
