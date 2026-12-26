const $=id=>document.getElementById(id);
// Typical densities in kg/m³ (film and fabric: kg/m²). Real stock varies.
const MAT={Cardboard:680,Balsa:160,'Birch plywood':630,PLA:1240,Fiberglass:1850,Polycarbonate:1200};
const SOFT={'Ripstop nylon':0.067,'Plastic film':0.024};
const NAMES={nose:'Nose cone',body:'Body tube',payload:'Payload section',coupler:'Coupler',fins:'Fin set',mount:'Motor mount',chute:'Parachute',streamer:'Streamer',lug:'Launch lug',booster:'Booster stage'};
const STACK=['nose','body','payload','booster'];
const DEF={booster:{len:.15,dia:.041,thk:.001,motor:'DEMO-S (fictional)'},nose:{shape:'ogive',len:.12,dia:.041,thk:.0015,mat:'PLA'},body:{len:.3,dia:.041,thk:.001},payload:{len:.12,dia:.041,thk:.001,cargo:0},
coupler:{pos:.4,len:.06,dia:.039,thk:.001},fins:{shape:'trapezoidal',pos:.34,count:3,root:.08,tip:.04,span:.05,sweep:.03,thk:.003,mat:'Balsa'},
mount:{pos:.35,len:.07,dia:.0198,thk:.0007},chute:{pos:.16,len:.06,dia:.3,mat:'Ripstop nylon'},streamer:{pos:.16,len:1,width:.05,mat:'Plastic film'},lug:{pos:.25,len:.04,dia:.0064,thk:.0004}};
const LABEL={motor:'Booster motor',len:'Length',dia:'Outer diameter',thk:'Wall thickness',pos:'Front position from nose tip',root:'Root chord',tip:'Tip chord',span:'Span',sweep:'Leading edge sweep',width:'Width',count:'Number of fins',cargo:'Payload mass',shape:'Shape',mat:'Material',mass:'Mass override (blank = estimate)'};
let uid=Date.now();
const make=type=>({id:++uid,type,mat:'Cardboard',mass:null,...DEF[type]});
const fresh=()=>({id:Date.now(),name:'Untitled rocket',parts:['nose','body','fins','mount','chute','lug'].map(make)});
function migrate(p){ // Phase 1 saves had only length and diameter
  if(p.parts)return p;
  const q={...fresh(),id:p.id,name:p.name},[n,b,f]=q.parts;
  n.dia=b.dia=p.diameter;n.len=Math.min(3*p.diameter,p.length*.4);b.len=p.length-n.len;f.pos=p.length-f.root;return q;
}
let project=fresh(),sel,imperial=false,db;
try{imperial=localStorage.getItem('imperial')==='1'}catch{}
const factor=k=>k==='mass'||k==='cargo'?(imperial?35.274:1000):k==='count'?1:(imperial?39.3701:1000);
const unit=k=>k==='mass'||k==='cargo'?(imperial?'oz':'g'):k==='count'?'':(imperial?'in':'mm');
const show=(v,k)=>+(v*factor(k)).toFixed(imperial?3:1);
const toast=t=>{$('toast').textContent=t;clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').textContent='',2500)};

function radius(p,x){ // nose profile
  const R=p.dia/2,L=p.len;
  if(p.shape==='conical')return R*x/L;
  if(p.shape==='elliptical')return R*Math.sqrt(Math.max(0,1-((L-x)/L)**2));
  const o=(R*R+L*L)/(2*R);return Math.max(0,Math.sqrt(o*o-(L-x)**2)+R-o);
}
function mass(p){
  if(p.mass!=null)return p.mass+(p.cargo||0);
  if(p.type==='chute')return Math.PI*p.dia**2/4*SOFT[p.mat];
  if(p.type==='streamer')return p.len*p.width*SOFT[p.mat];
  const rho=MAT[p.mat];
  if(p.type==='fins'){const a=p.shape==='elliptical'?Math.PI/4*p.root*p.span:(p.root+(p.shape==='triangular'?0:p.tip))/2*p.span;return a*p.thk*p.count*rho}
  const t=Math.min(p.thk,p.dia/2);
  if(p.type==='nose'){let a=0;for(let i=0;i<50;i++){const h=p.len/50,r0=radius(p,i*h),r1=radius(p,(i+1)*h);a+=Math.PI*(r0+r1)*Math.hypot(h,r1-r0)}return a*t*rho}
  return Math.PI*t*(p.dia-t)*p.len*rho+(p.cargo||0);
}
function layout(){let x=0;const s=project.parts.filter(p=>STACK.includes(p.type)).map(p=>{const q={p,x};x+=p.len;return q});
  return{s,L:x,D:Math.max(0,...s.map(q=>q.p.dia)),m:project.parts.reduce((a,p)=>a+mass(p),0)}}

function draw(){
  const {s,L,D}=layout(),P=project.parts;
  const end=Math.max(L,...P.map(p=>(p.pos||0)+(p.type==='fins'?Math.max(p.root,p.sweep+p.tip):0)),.01);
  const half=D/2+Math.max(0,...P.map(p=>p.type==='fins'?p.span:p.type==='lug'?p.dia:0))||.02;
  const k=Math.min(300/end,62/half),ox=(320-end*k)/2,X=v=>ox+v*k,Y=v=>70+v*k;
  const rAt=x=>{const q=s.find(q=>x>=q.x&&x<=q.x+q.p.len)||s.at(-1);return q?q.p.type==='nose'?radius(q.p,Math.min(x-q.x,q.p.len)):q.p.dia/2:0};
  const rect=(x,y,w,h)=>`M${X(x)} ${Y(y)}h${w*k}v${h*k}h${-w*k}Z`;
  const out=P.map(p=>{
    let d='',dash='';
    if(p.type==='nose'){const x0=s.find(q=>q.p===p).x,pts=[...Array(31)].map((_,i)=>[x0+p.len*i/30,radius(p,p.len*i/30)]);
      d='M'+[...pts.map(([x,r])=>`${X(x)} ${Y(-r)}`),...pts.reverse().map(([x,r])=>`${X(x)} ${Y(r)}`)].join('L')+'Z'}
    else if(STACK.includes(p.type))d=rect(s.find(q=>q.p===p).x,-p.dia/2,p.len,p.dia);
    else if(p.type==='fins'){const r=rAt(p.pos+p.root/2);for(const g of[-1,1]){const at=(x,h)=>`${X(p.pos+x)} ${Y(g*(r+h))}`;
      d+=p.shape==='elliptical'?`M${at(0,0)}A${p.root*k/2} ${p.span*k} 0 0 ${g<0?1:0} ${at(p.root,0)}`
      :`M${at(0,0)}L${at(p.sweep,p.span)}${p.shape==='trapezoidal'?'L'+at(p.sweep+p.tip,p.span):''}L${at(p.root,0)}`}}
    else if(p.type==='lug')d=rect(p.pos,-rAt(p.pos)-p.dia,p.len,p.dia);
    else{const soft=p.type==='chute'||p.type==='streamer',w=soft?(p.type==='chute'?p.len:.05):p.len,h=soft?rAt(p.pos)*1.4:p.dia;d=rect(p.pos,-h/2,w,h);dash='stroke-dasharray="4 3"'}
    return `<path d="${d}" data-id="${p.id}" fill="transparent" stroke="${p.id===sel?'#ffb547':'#e6eef5'}" stroke-width="${p.id===sel?2.5:1}" ${dash}/>`;
  }).join('');
  document.querySelectorAll('.draw').forEach(e=>e.innerHTML=out);
}
function warnings(){
  const {s,L}=layout(),w=[];
  if(s[0]?.p.type!=='nose')w.push('The front section should be a nose cone.');
  if(s.slice(1).some(q=>q.p.type==='nose'))w.push('A nose cone is behind another section.');
  for(const p of project.parts){
    if(p.pos!=null&&p.pos+(p.type==='fins'?p.root:p.type==='chute'||p.type==='streamer'?0:p.len)>L+1e-6)w.push(`${NAMES[p.type]} extends past the airframe.`);
    if(p.type==='coupler'||p.type==='mount'){const q=s.find(q=>p.pos>=q.x&&p.pos<q.x+q.p.len);if(q&&p.dia>q.p.dia-2*q.p.thk+1e-6)w.push(`${NAMES[p.type]} is wider than the inside of the airframe.`)}
  }
  return w.join(' ');
}
function render(){
  const {L,D,m}=layout();
  $('title').textContent=project.name;$('units').textContent=imperial?'Imperial':'SI';
  const t=`Length ${show(L)} ${unit()}, diameter ${show(D)} ${unit()}, estimated mass ${show(m,'mass')} ${unit('mass')} without motor.`;
  $('dims').textContent=$('totals').textContent=t;$('warn').textContent=warnings();
  $('parts').querySelectorAll('button').forEach(b=>{const p=project.parts.find(p=>p.id==b.dataset.id);b.textContent=`${NAMES[p.type]}, ${show(mass(p),'mass')} ${unit('mass')}`});
  draw();
}
function field(p,key){
  const l=document.createElement('div');l.className='field';const opts=key==='motor'?Object.keys(MOTORS):key==='mat'?Object.keys(p.type==='chute'||p.type==='streamer'?SOFT:MAT):key==='shape'?(p.type==='nose'?['ogive','conical','elliptical']:['trapezoidal','triangular','elliptical']):null;
  const i=document.createElement(opts?'select':'input');
  l.append(LABEL[key]+(opts||!unit(key)?'':` (${unit(key)})`),i);
  if(opts){i.append(...opts.map(o=>new Option(o)));i.value=p[key];i.onchange=()=>{p[key]=i.value;fill()}}
  else{if(key!=='mass'){const row=steppers(i,key);l.append(row)}i.type='number';i.step='any';i.inputMode='decimal';i.value=p[key]==null?'':show(p[key],key);
    i.oninput=()=>{const v=i.value===''?null:i.value/factor(key);
      let ok=v===null?key==='mass':v>=0&&v<=(key==='mass'||key==='cargo'?20:5);
      if(ok&&['len','dia','thk','root','span','width'].includes(key))ok=v>=.0001;
      if(key==='count')ok=Number.isInteger(v)&&v>=2&&v<=8;
      if(ok&&p.type==='nose'&&(key==='len'||key==='dia'))ok=(key==='len'?v:p.len)>=(key==='dia'?v:p.dia)/2;
      $('error').textContent=ok?'':'That value is out of range, so the last valid one is still used.';
      if(ok){p[key]=v;render()}}}
  return l;
}
function fill(){
  if(!project.parts.some(p=>p.id===sel))sel=project.parts[0]?.id;
  $('name').value=project.name;$('error').textContent='';
  $('parts').replaceChildren(...project.parts.map(p=>{const b=document.createElement('button');b.dataset.id=p.id;b.setAttribute('aria-pressed',p.id===sel);b.onclick=()=>{sel=p.id;fill()};return b}));
  const p=project.parts.find(p=>p.id===sel),ed=$('editor');ed.replaceChildren();
  if(p){
    const h=document.createElement('h2');h.textContent=NAMES[p.type];
    const keys=Object.keys(DEF[p.type]).filter(k=>k!=='mat'&&k!=='thk'&&!(k==='tip'&&p.shape!=='trapezoidal')&&!(k==='sweep'&&p.shape==='elliptical'));
    const more=document.createElement('details'),sum=document.createElement('summary');sum.textContent='More options (material, thickness, weight)';
    more.open=advanced;more.ontoggle=()=>advanced=more.open;
    more.append(sum,...[...('thk' in DEF[p.type]?['thk']:[]),'mat','mass'].map(k=>field(p,k)));
    ed.append(h,...keys.map(k=>field(p,k)),more);
    const btn=(t,f)=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;ed.append(b,' ')};
    const move=d=>()=>{const a=project.parts,i=a.indexOf(p);let j=i+d;while(a[j]&&!STACK.includes(a[j].type))j+=d;if(a[j]){[a[i],a[j]]=[a[j],a[i]];fill()}};
    if(STACK.includes(p.type)){btn('Move forward',move(-1));btn('Move aft',move(1))}
    if(p.type==='fins'||p.type==='mount')btn('Move to tail',()=>{const {s,L}=layout(),next=s.find(q=>q.p.type==='booster'&&q.x>p.pos+1e-6);p.pos=Math.max(0,(next?next.x:L)-(p.type==='fins'?p.root:p.len));fill()});
    if(p.type==='nose'||p.type==='body'||p.type==='payload')btn('Same width for all sections',()=>{project.parts.forEach(q=>{if(STACK.includes(q.type))q.dia=p.dia});fill()});
    btn('Remove',()=>{const x=p.type==='booster'?layout().s.find(q=>q.p===p).x:1e9;project.parts=project.parts.filter(q=>q!==p&&!(q.pos>=x-1e-6));fill()});
  }
  render();
}
function go(page){
  if(!$(page))page='home';
  document.querySelectorAll('section').forEach(s=>s.hidden=s.id!==page);
  document.querySelectorAll('nav button').forEach(b=>b.dataset.go===page?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  if(page==='designer')fill();
  if(page==='projects')list();
  scrollTo(0,0);
}
$('type').append(...Object.entries(NAMES).map(([v,t])=>new Option(t,v)));
$('add').onclick=()=>{const p=make($('type').value);project.parts.push(p);sel=p.id;fill()};
const stageBtn=document.createElement('button');stageBtn.textContent='Add booster stage';$('add').after(' ',stageBtn);
stageBtn.onclick=()=>{
  if(project.parts.filter(p=>p.type==='booster').length>=2){toast('Three stages is the limit');return}
  const {L,D}=layout(),b=make('booster'),fin=make('fins'),m=make('mount');b.dia=D||b.dia;fin.pos=L+b.len-fin.root;m.pos=L+b.len-m.len;
  project.parts.push(b,fin,m);sel=b.id;fill()};
// Stepper buttons beside every number
let advanced=false;
function steppers(i,key){
  const row=document.createElement('div');row.className='step';
  const size=()=>key==='count'?1:key==='thk'?(imperial?.005:.1):key==='dia'?(imperial?.05:1):(imperial?.25:5);
  const b=(t,d)=>{const x=document.createElement('button');x.textContent=t;x.setAttribute('aria-label',(d<0?'Less ':'More ')+LABEL[key]);
    x.onclick=()=>{i.value=+Math.max(0,Number(i.value)+d*size()).toFixed(3);i.dispatchEvent(new Event('input'))};return x};
  row.append(b('−',-1),i,b('+',1));return row;
}
// Ready-made starting points
function ready(kind){
  if(!confirm('Replace the current design? Unsaved changes will be lost.'))return;
  project=fresh();
  const [n,body,fin,mount,chute,lug]=project.parts;
  project.motor=kind==='Large'?'DEMO-L (fictional)':'DEMO-S (fictional)';
  if(kind==='Large'){project.name='Large rocket';project.motor='DEMO-L (fictional)';
    Object.assign(n,{len:.16,dia:.054});Object.assign(body,{len:.45,dia:.054,thk:.0012});Object.assign(fin,{pos:.5,root:.11,tip:.055,span:.072,sweep:.048});Object.assign(mount,{pos:.49,len:.11,dia:.0305});chute.dia=.45}
  if(kind==='Two-stage'){project.name='Two-stage rocket';const x=n.len+body.len,b=make('booster'),f=make('fins'),m=make('mount');f.pos=x+b.len-f.root;m.pos=x+b.len-m.len;project.parts.push(b,f,m)}
  if(kind==='Small')project.name='Small rocket';
  sel=project.parts[0].id;fill();toast(project.name+' loaded');
}
const starts=document.createElement('p');starts.append('Start with: ');
for(const k of ['Small','Large','Two-stage']){const b=document.createElement('button');b.textContent=k;b.onclick=()=>ready(k);starts.append(b,' ')}
$('parts').before(starts);
const hint=document.createElement('p');hint.className='note';hint.textContent='Tap a part in the drawing or the list to change it.';$('parts').before(hint);
$('type').closest('label').before($('editor'));
document.querySelector('#designer .draw').onclick=e=>{const id=Number(e.target.dataset.id);if(id){sel=id;fill()}};
$('name').oninput=()=>{project.name=$('name').value.trim()||'Untitled rocket';render()};
// Storage
const open=new Promise((res,rej)=>{const r=indexedDB.open('rocketbench',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('projects',{keyPath:'id'});
  r.onsuccess=()=>res(db=r.result);r.onerror=()=>rej(r.error)});
const tx=(mode,fn)=>open.then(()=>new Promise((res,rej)=>{const t=db.transaction('projects',mode),r=fn(t.objectStore('projects'));t.oncomplete=()=>res(r.result);t.onerror=t.onabort=()=>rej(t.error)}));
async function list(){
  try{
    const all=await tx('readonly',s=>s.getAll());
    $('list').replaceChildren(...all.reverse().map(p=>{
      const li=document.createElement('li'),a=document.createElement('button'),x=document.createElement('button');
      a.textContent=`Open ${p.name}`;x.textContent='Delete';
      a.onclick=()=>{project=migrate(structuredClone(p));location.hash='designer'};
      x.onclick=async()=>{if(x.textContent==='Delete'){x.textContent='Tap to confirm';return}
        try{await tx('readwrite',s=>s.delete(p.id));toast('Deleted');list()}catch{toast('Could not delete. Try again.')}};
      li.append(a,x);return li}));
    if(!all.length)$('list').textContent='No saved projects yet. Design one and tap Save project.';
  }catch{$('list').textContent='Storage is unavailable. Leave incognito mode and reload.'}
}
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>location.hash=b.dataset.go);
onhashchange=()=>go(location.hash.slice(1));
$('units').onclick=()=>{imperial=!imperial;try{localStorage.setItem('imperial',imperial?'1':'0')}catch{}fill()};
$('save').onclick=async()=>{try{await tx('readwrite',s=>s.put({...project}));toast('Saved')}catch{toast('Could not save. Check browser storage.')}};
$('new').onclick=()=>{project=fresh();location.hash='designer'};
let prompt_;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt_=e;$('install').hidden=false});
$('install').onclick=()=>{prompt_.prompt();$('install').hidden=true};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
render();go(location.hash.slice(1));
