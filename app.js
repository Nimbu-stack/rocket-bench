const $=id=>document.getElementById(id);
const fresh=()=>({id:Date.now(),name:'Untitled rocket',length:0.6,diameter:0.041}); // metres
let project=fresh(),imperial=false,db;
try{imperial=localStorage.getItem('imperial')==='1'}catch{}
const factor=()=>imperial?39.3701:1000, unit=()=>imperial?'in':'mm';
const show=m=>+(m*factor()).toFixed(imperial?3:1);
const toast=t=>{$('toast').textContent=t;clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').textContent='',2500)};

function draw(){
  const {length:L,diameter:D}=project;
  const s=Math.min(290/L,70/(D*2.6)), l=L*s, d=D*s, x=(320-l)/2, y=55-d/2, n=Math.min(3*d,l*0.4);
  $('draw').innerHTML=`<g fill="none" stroke="#e6eef5" stroke-width="1.5">
  <path d="M${x} 55Q${x+n*0.5} ${y} ${x+n} ${y}H${x+l}V${y+d}H${x+n}Q${x+n*0.5} ${y+d} ${x} 55Z"/>
  <path d="M${x+l-2*d} ${y}L${x+l-d} ${y-d*0.8}H${x+l}V${y}M${x+l-2*d} ${y+d}L${x+l-d} ${y+d*1.8}H${x+l}V${y+d}"/></g>`;
}
function render(){
  $('title').textContent=project.name;
  $('units').textContent=imperial?'Imperial':'SI';
  document.querySelectorAll('.u').forEach(e=>e.textContent=unit());
  $('dims').textContent=`Length ${show(project.length)} ${unit()}, diameter ${show(project.diameter)} ${unit()}. Illustrative outline: nose and fin shapes are fixed for now.`;
  draw();
}
function fill(){$('name').value=project.name;$('length').value=show(project.length);$('diameter').value=show(project.diameter);$('error').textContent='';render()}
function edit(){
  const L=$('length').value/factor(), D=$('diameter').value/factor();
  const ok=L>=0.1&&L<=5&&D>=0.01&&D<=0.3&&L>=4*D;
  $('error').textContent=ok?'':'Use length 100–5000 mm (3.94–196.8 in), diameter 10–300 mm (0.394–11.81 in), and length at least 4 × diameter.';
  $('save').disabled=!ok;
  project.name=$('name').value.trim()||'Untitled rocket';
  if(ok){project.length=L;project.diameter=D}
  render();
}
function go(page){
  if(!$(page))page='home';
  document.querySelectorAll('section').forEach(s=>s.hidden=s.id!==page);
  document.querySelectorAll('nav button').forEach(b=>b.dataset.go===page?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  if(page==='designer'){fill();$('save').disabled=false}
  if(page==='projects')list();
  scrollTo(0,0);
}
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
      a.onclick=()=>{project={...p};render();go('designer')};
      x.onclick=async()=>{if(x.textContent==='Delete'){x.textContent='Tap to confirm';return}
        try{await tx('readwrite',s=>s.delete(p.id));toast('Deleted');list()}catch{toast('Could not delete. Try again.')}};
      li.append(a,x);return li}));
    if(!all.length)$('list').textContent='No saved projects yet. Design one and tap Save project.';
  }catch{$('list').textContent='Storage is unavailable. Leave incognito mode and reload.'}
}
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>location.hash=b.dataset.go);
onhashchange=()=>go(location.hash.slice(1));
['name','length','diameter'].forEach(i=>$(i).oninput=edit);
$('units').onclick=()=>{imperial=!imperial;try{localStorage.setItem('imperial',imperial?'1':'0')}catch{}fill();$('save').disabled=false};
$('save').onclick=async()=>{try{await tx('readwrite',s=>s.put({...project}));toast('Saved')}catch{toast('Could not save. Check browser storage.')}};
$('new').onclick=()=>{project=fresh();location.hash='designer'};
let prompt_;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt_=e;$('install').hidden=false});
$('install').onclick=()=>{prompt_.prompt();$('install').hidden=true};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
render();go(location.hash.slice(1));
