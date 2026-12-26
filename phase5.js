const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
function chart(box,title,unitText,pts){
  const n=Math.ceil(pts.length/250),d=[];
  for(let i=0;i<pts.length;i+=n){const b=pts.slice(i,i+n);let a=b[0],z=b[0];for(const p of b){if(p[1]<a[1])a=p;if(p[1]>z[1])z=p}d.push(...(a[0]<z[0]?[a,z]:[z,a]))}
  const T=d.at(-1)[0]||1,lo=Math.min(0,...d.map(p=>p[1])),hi=Math.max(1e-9,...d.map(p=>p[1]));
  const y=v=>130-(v-lo)/(hi-lo)*120,info=el('p',`Max ${hi.toFixed(1)}, min ${lo.toFixed(1)}, 0 to ${T.toFixed(1)} s. Touch to read.`),wrap=el('div');
  info.className='note';
  wrap.innerHTML=`<svg viewBox="0 0 320 140" style="width:100%;touch-action:pan-y;border:1px solid var(--line)"><path d="M0 ${y(0)}H320" stroke="#2d4a68"/><path fill="none" stroke="#ffb547" stroke-width="1.5" d="M${d.map(p=>`${p[0]/T*320} ${y(p[1])}`).join('L')}"/></svg>`;
  const svg=wrap.firstChild;
  svg.onpointerdown=svg.onpointermove=e=>{const r=svg.getBoundingClientRect(),t=(e.clientX-r.left)/r.width*T,p=pts.reduce((a,b)=>Math.abs(b[0]-t)<Math.abs(a[0]-t)?b:a);info.textContent=`${p[0].toFixed(2)} s: ${p[1].toFixed(1)} ${unitText}`};
  box.append(el('h2',`${title} (${unitText})`),wrap,info);
}
let lastSim;
function graphs(r,u){
  if(r)lastSim=[r,u];else if(!lastSim)return;
  [r,u]=lastSim;const box=$('graphs');box.replaceChildren();
  if(!r.liftoff)return;
  const rows=$('ascent').checked?r.rows.filter(x=>x.t<=r.tApo):r.rows;
  for(const [title,key,k] of [['Altitude','h','d'],['Velocity','v','v'],['Acceleration','a','a'],['Thrust','F','f']])chart(box,title,u[k][1],rows.map(x=>[x.t,x[key]*u[k][0]]));
}
$('ascent').onchange=()=>graphs();

const DEMO=Object.keys(MOTORS);
function parseCSV(text){
  const m={},curve=[];let data=false;
  for(const line of text.split(/\r?\n/)){
    const [a,...rest]=line.split(',').map(s=>s.trim());if(!a)continue;
    if(a==='time_s'){data=true;continue}
    if(data){const p=[Number(a),Number(rest[0])];if(!rest[0]||!p.every(Number.isFinite)||p[0]<0||p[1]<0)throw Error('Bad curve row: '+line);curve.push(p)}
    else m[a]=rest.join(',').replace(/,+$/,'');
  }
  const num=k=>{const v=Number(m[k]);if(!(v>0))throw Error(k+' must be a number above 0.');return v/1000};
  if(!m.name)throw Error('name is missing.');
  if(curve[0]?.[0]>0)curve.unshift([0,0]);
  if(curve.length<3||curve.some((p,i)=>i&&p[0]<=curve[i-1][0]))throw Error('Need a time_s,thrust_N header, then rows with increasing times.');
  if(curve.at(-1)[1]!==0||!(impulse(curve)>0))throw Error('The curve needs some thrust and must end at 0.');
  const o={name:m.name.slice(0,40),source:(m.source||'not stated').slice(0,120),dia:num('diameter_mm'),len:num('length_mm'),total:num('total_g'),prop:num('propellant_g'),curve};
  if(o.prop>=o.total)throw Error('propellant_g must be less than total_g.');
  return o;
}
const toCSV=o=>`name,${o.name}\ndiameter_mm,${o.dia*1000}\nlength_mm,${o.len*1000}\ntotal_g,${o.total*1000}\npropellant_g,${o.prop*1000}\nsource,${o.source}\ntime_s,thrust_N\n${o.curve.map(p=>p.join()).join('\n')}`;
const mdb=new Promise((res,rej)=>{const r=indexedDB.open('rocketmotors',1);r.onupgradeneeded=()=>r.result.createObjectStore('m',{keyPath:'name'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const mtx=(mode,fn)=>mdb.then(db=>new Promise((res,rej)=>{const t=db.transaction('m',mode),r=fn(t.objectStore('m'));t.oncomplete=()=>res(r.result);t.onerror=t.onabort=()=>rej(t.error)}));
function showMotors(){
  $('mlist').replaceChildren(...Object.entries(MOTORS).map(([name,m])=>{
    const box=el('details'),I=impulse(m.curve),T=m.curve.at(-1)[0];
    box.append(el('summary',name),el('p',DEMO.includes(name)?'Sample data, invented for testing.':`Imported by you, not verified by this app. Source: ${m.source}`),
      el('p',`Total impulse ${I.toFixed(1)} N·s. Average thrust ${(I/T).toFixed(1)} N. Burn time ${T} s. Propellant ${(m.prop*1000).toFixed(1)} g. Motor ${(m.total*1000).toFixed(1)} g. Size ${(m.dia*1000).toFixed(0)} × ${(m.len*1000).toFixed(0)} mm.`));
    chart(box,'Thrust curve','N',m.curve);
    if(!DEMO.includes(name)){const b=el('button','Delete motor');b.onclick=async()=>{if(!confirm(`Delete ${name}?`))return;await mtx('readwrite',s=>s.delete(name));delete MOTORS[name];motorsChanged()};box.append(b);
      const x=el('button','Export CSV');x.onclick=()=>{const a=el('a');a.href=URL.createObjectURL(new Blob([toCSV(m)],{type:'text/csv'}));a.download=name.replace(/[^\w-]+/g,'_')+'.csv';a.click()};box.append(' ',x)}
    return box}));
}
function motorsChanged(){
  $('motor').replaceChildren(...Object.keys(MOTORS).map(k=>new Option(k)));
  if(MOTORS[project.motor])$('motor').value=project.motor;
  showMotors();$('motor').dispatchEvent(new Event('input'));
}
async function addMotor(o){if(DEMO.includes(o.name))throw Error('That name belongs to a sample motor.');await mtx('readwrite',s=>s.put(o));MOTORS[o.name]=o}
$('import').onclick=async()=>{try{await addMotor(parseCSV($('csv').value));motorsChanged();$('msg').textContent='Motor imported.'}catch(e){$('msg').textContent=e.message}};
$('csv').addEventListener('input',()=>$('msg').textContent='');
$('csvfile').onchange=async e=>{if(e.target.files[0])$('csv').value=await e.target.files[0].text()};

// Backup and restore
const clean=p=>({id:Number(p.id)||Date.now(),name:String(p.name).slice(0,40),motor:String(p.motor||''),
  sim:p.sim&&Object.fromEntries(['cd','delay','ccd','scd','rail'].map(k=>[k,Number(p.sim[k])])),
  parts:migrate(p).parts.map(q=>{if(!DEF[q.type])throw Error('Unknown component.');const o=make(q.type);
    for(const k of Object.keys(o)){if(k==='id'||k==='type')continue;const v=q[k];
      if(k==='mat'){if(v in MAT||v in SOFT)o[k]=v}else if(k==='shape'){if(['ogive','conical','elliptical','trapezoidal','triangular'].includes(v))o[k]=v}
      else if(k==='motor'){if(typeof v==='string')o[k]=v.slice(0,40)}
      else if(Number.isFinite(v)&&v>=0)o[k]=v}
    return o})});
$('export').onclick=async()=>{
  const data={projects:await tx('readonly',s=>s.getAll()),motors:(await mtx('readonly',s=>s.getAll())).map(toCSV)};
  const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download='rocket-bench-backup.json';a.click();
};
$('restore').onchange=async e=>{
  try{const data=JSON.parse(await e.target.files[0].text()),ps=data.projects.map(clean),ms=data.motors.map(parseCSV);
    for(const m of ms)await addMotor(m);
    for(const p of ps)await tx('readwrite',s=>s.put(p));
    motorsChanged();list();toast('Backup restored');
  }catch{toast('That file could not be restored.')}
  e.target.value='';
};
showMotors();
mtx('readonly',s=>s.getAll()).then(all=>{all.forEach(m=>MOTORS[m.name]=m);motorsChanged()}).catch(()=>$('msg').textContent='Motor storage is unavailable.');

// Keep the working design when Android closes the app
const keep=()=>{try{localStorage.setItem('draft',JSON.stringify(project))}catch{}};
try{const d=localStorage.getItem('draft');if(d){project=clean(JSON.parse(d));render();dispatchEvent(new Event('hashchange'))}}catch{}
addEventListener('pagehide',keep);document.addEventListener('visibilitychange',keep);addEventListener('hashchange',keep);
