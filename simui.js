(()=>{
let rail=1;
const u=()=>imperial?{d:[3.28084,'ft'],v:[3.28084,'ft/s'],a:[3.28084,'ft/s²'],f:[.224809,'lbf']}:{d:[1,'m'],v:[1,'m/s'],a:[1,'m/s²'],f:[1,'N']};
const n=(x,k,p=1)=>x==null?'n/a':(x*u()[k][0]).toFixed(p)+' '+u()[k][1];
function run(){
  if(location.hash!=='#sim')return;
  const motor=MOTORS[project.motor]?project.motor:$('motor').value;
  $('raillabel').textContent=`Launch rail length (${u().d[1]})`;
  const o={motor,cd:+$('cd').value,delay:+$('delay').value,chuteCd:+$('ccd').value,streamerCd:+$('scd').value,rail};
  project.sim={cd:o.cd,delay:o.delay,ccd:o.chuteCd,scd:o.streamerCd,rail};
  $('graphs').replaceChildren();$('fly').hidden=true;
  const bad=!(o.cd>0&&o.cd<=2&&o.delay>=0&&o.delay<=30&&o.chuteCd>0&&o.chuteCd<=2.5&&o.streamerCd>0&&o.streamerCd<=1&&rail>0&&rail<=10);
  if(bad||!project.parts.some(p=>STACK.includes(p.type))){$('out').textContent=bad?'Check the inputs: one is empty or out of range.':'Add a nose cone and body tube first.';return}
  staging.sep=[];staging.fire=[];
  const r=simulate(o),w=[...r.w],len=x=>x==null?'n/a':`${show(x)} ${unit()}`;
  const margin=cg=>r.cp==null?null:(r.cp-cg)/r.D,cal=x=>x==null?'n/a':x.toFixed(2)+' calibres';
  const m0=margin(r.cg0);
  if(m0!=null&&m0<1)w.unshift('UNSTABLE OR MARGINAL: do not fly this design. The flight figures assume straight flight and do not apply.');
  if(m0>3)w.push('Very high stability margin: expect turning into the wind.');
  if(!r.liftoff)w.unshift('No liftoff: the motor is too weak for this mass.');
  if(r.liftoff&&r.rail!=null&&r.rail<15)w.push(`Speed leaving the rail is low (under ${n(15,'v',0)}).`);
  if(!r.rec)w.push('No parachute or streamer: descent is ballistic and dangerous.');
  else if(r.land>7)w.push('Fast landing: consider a larger recovery device.');
  const table=(rows)=>'<table>'+rows.map(x=>`<tr><th>${x[0]}</th><td>${x[1]}</td></tr>`).join('')+'</table>';
  const f=r.liftoff;
  const step=Math.max(1,Math.floor(r.rows.length/14));
  $('out').innerHTML=`<p id="warns">${w.join('<br>')}</p><h2>Stability</h2>`+table([
   ['CG at liftoff, from nose',len(r.cg0)],['CG at burnout',len(r.cg1)],['CP, from nose',len(r.cp)],['Margin at liftoff',cal(m0)],['Margin at burnout',cal(margin(r.cg1))]])
  +'<h2>Flight</h2>'+table([['Liftoff mass',`${show(r.m0,'mass')} ${unit('mass')}`],['Total impulse',(r.I*u().f[0]).toFixed(1)+' '+u().f[1]+'·s'],['Average thrust',n(r.avg,'f')],['Burn time',r.burn+' s'],
   ...(f?[['Apogee',n(r.apogee,'d')],['Time to apogee',r.tApo.toFixed(1)+' s'],['Maximum velocity',n(r.vmax,'v')],['Maximum boost acceleration',n(r.amax,'a')],['Speed leaving rail',n(r.rail,'v')],['Speed at deployment',n(r.vDep,'v')],['Landing speed',n(r.land,'v')],['Flight duration',r.time.toFixed(1)+' s']]:[])])
  +(f?`<h2>Time samples</h2><div style="overflow-x:auto"><table><tr><th>s</th><th>Thrust ${u().f[1]}</th><th>Mass ${unit('mass')}</th><th>Alt ${u().d[1]}</th><th>Vel ${u().v[1]}</th><th>Acc ${u().a[1]}</th></tr>${r.rows.filter((_,i)=>i%step===0).map(x=>`<tr><td>${x.t.toFixed(1)}</td><td>${(x.F*u().f[0]).toFixed(1)}</td><td>${show(x.m,'mass')}</td><td>${(x.h*u().d[0]).toFixed(0)}</td><td>${(x.v*u().v[0]).toFixed(1)}</td><td>${(x.a*u().a[0]).toFixed(1)}</td></tr>`).join('')}</table></div>`:'');
  graphs(r,u());
}
const syncRail=()=>$('rail').value=+(rail*u().d[0]).toFixed(2);
$('motor').append(...Object.keys(MOTORS).map(k=>new Option(k)));
$('motor').addEventListener('input',()=>project.motor=$('motor').value);
['motor','cd','delay','ccd','scd'].forEach(i=>$(i).addEventListener('input',run));
$('rail').oninput=()=>{rail=$('rail').value/u().d[0];run()};
$('units').addEventListener('click',()=>{syncRail();run()});
const enter=()=>{const q=project.sim||{cd:.6,delay:4,ccd:.8,scd:.12,rail:1};['cd','delay','ccd','scd'].forEach(i=>$(i).value=q[i]);rail=q.rail;if(MOTORS[project.motor])$('motor').value=project.motor;syncRail();run()};
$('save2').onclick=()=>$('save').onclick();
addEventListener('hashchange',enter);enter();
})();

// One motor menu per stage, beside the main motor menu. Stage 1 fires first.
(()=>{
const box=document.createElement('div');$('motor').closest('label').after(box);
function menus(){
  const {s}=layout(),b=s.filter(q=>q.p.type==='booster').reverse(); // aftmost first
  $('motor').closest('label').firstChild.textContent=b.length?`Stage ${b.length+1} motor (top)`:'Motor';
  box.replaceChildren(...b.map((q,i)=>{
    const l=document.createElement('label'),sel=document.createElement('select');
    sel.append(...Object.keys(MOTORS).map(k=>new Option(k)));sel.value=MOTORS[q.p.motor]?q.p.motor:$('motor').value;
    sel.onchange=()=>{q.p.motor=sel.value;$('motor').dispatchEvent(new Event('input'));menus()};
    l.append(`Stage ${i+1} motor (booster)`,sel);
    const end=i?b[i-1].x:1e9,mount=project.parts.find(p=>p.type==='mount'&&p.pos>=q.x-1e-6&&p.pos<end-1e-6);
    const note=!mount?'No motor mount in this stage.':mount.dia-2*mount.thk<MOTORS[sel.value].dia-1e-4?'This motor is wider than this stage’s motor mount.':'';
    if(note){const n=document.createElement('p');n.style.color='var(--accent)';n.textContent=note;l.append(n)}
    return l}));
}
addEventListener('hashchange',()=>{if(location.hash==='#sim')menus()});
$('motor').addEventListener('change',menus);
if(location.hash==='#sim')menus();
})();
