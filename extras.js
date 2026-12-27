(()=>{
const make2=(tag,text,parent)=>{const e=document.createElement(tag);if(text)e.textContent=text;parent?.append(e);return e};
// ---- Friendlier layout ----
const icons={home:'🏠',designer:'✏️',view3d:'🧊',sim:'🚀',motors:'🔥',projects:'💾',tunnel:'💨'};
function tidy(){
  const sim=$('sim'),fly=$('fly');if(!fly||fly.dataset.tidy)return;fly.dataset.tidy=1;
  const kids=[...fly.children],text=e=>e.textContent;
  const box=kids.find(e=>e.style.height==='420px'),pad=kids.find(e=>e.tagName==='DIV'&&e!==box&&e.querySelector('span')),stage=kids.find(e=>e.tagName==='P'&&e.textContent.includes('Detach'));
  const labels=kids.filter(e=>e.tagName==='LABEL');
  const actions=make2('div');actions.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin:8px 0';actions.append($('play'),$('restart'),...kids.filter(e=>e.textContent==='Cut parachute'));
  const group=(title,items)=>{const d=make2('details');make2('summary',title,d);d.append(...items);return d};
  const speed=labels.find(l=>l.contains($('speed'))),sound=labels.find(l=>text(l).includes('Sound'));
  const rest=labels.filter(l=>l!==speed&&l!==sound),scene=rest.filter(l=>/Wind|Gusts|Terrain|Weather|airflow|Launch site|Ground temp/i.test(text(l))),control=rest.filter(l=>!scene.includes(l));
  fly.prepend(...[box,actions,stage,pad,speed,sound,group('🌬️ Wind, weather and scenery',scene),group('🎮 Staging, fins and launch',control)].filter(Boolean));
  const tune=['cd','delay','ccd','scd','rail'].map(i=>$(i).closest('label'));
  sim.insertBefore(group('⚙️ Drag, parachute and rail settings',tune),fly);
  const tip=make2('p','Choose a motor, then tap Launch. Open a section below to change more.');tip.className='note';sim.querySelector('h1').after(tip);
}
// ---- Wind tunnel ----
const sec=make2('section','',document.querySelector('main'));sec.id='tunnel';sec.hidden=true;
make2('h1','Wind tunnel',sec);
const box=make2('div','',sec);box.style.cssText='height:340px;border:1px solid var(--line);touch-action:none;background:#08111c';
const slider=(title,min,max,value,unit)=>{const l=make2('label','',sec),c=make2('span','',l),i=make2('input','',l);Object.assign(i,{type:'range',min,max,step:1,value});const show2=()=>c.textContent=`${title}: ${i.value} ${unit}`;i.addEventListener('input',show2);show2();return i};
const speed=slider('Air speed',5,150,40,'m/s'),aoa=slider('Angle of attack',-20,20,0,'°'),fin=slider('Fin deflection (+ lifts the nose)',-15,15,0,'°');
const freeL=make2('label','',sec),free=make2('input','',freeL);free.type='checkbox';free.style.cssText='display:inline;width:24px;min-height:24px;vertical-align:middle';freeL.append(' Let the rocket pivot freely about its CG');
const nudge=make2('button','Nudge the nose',sec),out=make2('div','',sec);
make2('p','Air lines are an illustration, not CFD. Forces use simple small-angle estimates.',sec).className='note';
let renderer,scene,camera,pivot,fins=[],lines,seeds=[],S,ang=0,om=0,theta=0,phi=1.45,dist=7.5,raf=0,last=0,clock=0;
function setup(){
  if(renderer)return true;
  try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true})}catch{out.textContent='The wind tunnel needs WebGL and the 3D library. Go online once, then reload.';return false}
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));box.append(renderer.domElement);
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(40,1,.1,100);
  const sun=new THREE.DirectionalLight(0xffffff,.8);sun.position.set(-2,4,5);scene.add(sun,new THREE.HemisphereLight(0xffffff,0x223344,.6));
  const grid=new THREE.GridHelper(10,20,0x2d4a68,0x1b3047);grid.position.y=-1.8;scene.add(grid);
  for(let i=0;i<7;i++)for(let j=0;j<5;j++)seeds.push([(i-3)*.3,(j-2)*.3]);
  lines=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(seeds.length*50*6),3)).setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(seeds.length*50*6),3)),new THREE.LineBasicMaterial({vertexColors:true}));
  lines.frustumCulled=false;scene.add(lines);
  let o=null;
  box.onpointerdown=e=>{box.setPointerCapture(e.pointerId);o=[e.clientX,e.clientY]};
  box.onpointerup=box.onpointercancel=()=>o=null;
  box.onpointermove=e=>{if(!o)return;theta-=(e.clientX-o[0])*.01;phi=Math.max(.15,Math.min(2.9,phi-(e.clientY-o[1])*.01));o=[e.clientX,e.clientY]};
  return true;
}
function build(){
  if(pivot){scene.remove(pivot);pivot.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})}
  const st=stability(),{s,L}=layout(),M=MOTORS[project.motor]||Object.values(MOTORS)[0],mount=project.parts.find(p=>p.type==='mount');
  const xm=mount?mount.pos+mount.len/2:L-M.len/2,cg=(st.mx+M.total*xm)/(st.m+M.total),k=4/L;
  const fp=project.parts.filter(p=>p.type==='fins').at(-1);
  let J=M.total*((xm-cg)**2+M.len**2/12);for(const p of project.parts){const c=centroid(p,s.find(q=>q.p===p)?.x);J+=mass(p)*((c-cg)**2+(p.len||p.root||0)**2/12)}
  S={L,k,cg,cp:st.cp,cn:st.cn||2,D:st.D,J,arm:fp?fp.pos+fp.root/2-cg:0,cnf:fp?Math.max(0,(st.cn||2)-2):0,R:x=>{const q=s.find(q=>x>=q.x&&x<=q.x+q.p.len);return!q?0:q.p.type==='nose'?radius(q.p,x-q.x):q.p.dia/2}};
  pivot=new THREE.Group();scene.add(pivot);const body=new THREE.Group();body.rotation.z=Math.PI/2;pivot.add(body);
  const inner=new THREE.Group();inner.scale.setScalar(k);inner.position.y=-(L-cg)*k;body.add(inner);
  const add=(g,color)=>{const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color,roughness:.35,metalness:.3,side:THREE.DoubleSide}));inner.add(m);return m};
  for(const {p,x} of s){
    if(p.type==='nose')add(new THREE.LatheGeometry([...Array(25)].map((_,i)=>new THREE.Vector2(radius(p,p.len*i/24),-p.len*i/24)),32),0xe06c55).position.y=L-x;
    else add(new THREE.CylinderGeometry(p.dia/2,p.dia/2,p.len,32),0xdfe7ee).position.y=L-x-p.len/2;
  }
  fins=[];
  for(const p of project.parts.filter(p=>p.type==='fins')){
    const R=S.R(p.pos+p.root/2),pts=p.shape==='elliptical'?[...Array(17)].map((_,i)=>[p.root/2*(1-Math.cos(Math.PI*i/16)),p.span*Math.sin(Math.PI*i/16)]):finPoints(p);
    for(let i=0;i<p.count;i++){const g=new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a,h])=>new THREE.Vector2(R+h,-a))),{depth:p.thk,bevelEnabled:false});g.translate(0,0,-p.thk/2);
      const m=add(g,0xf2c14e);m.position.y=L-p.pos;m.rotation.order='YXZ';m.rotation.y=2*Math.PI*(i+.25)/p.count;fins.push(m)}
  }
  // CG (amber) and CP (blue) markers
  for(const [at,color] of [[S.cg,0xffb547],[S.cp,0x4aa8ff]])if(at!=null){const m=new THREE.Mesh(new THREE.SphereGeometry(.09,16,12),new THREE.MeshBasicMaterial({color,depthTest:false}));m.position.x=(at-S.cg)*k;m.renderOrder=2;pivot.add(m)}
}
function physics(dt){
  const V=+speed.value,d=fin.value*Math.PI/180,q=.5*1.225*V*V,A=Math.PI*S.D**2/4,s=S.cp==null?-S.D:S.cp-S.cg;
  const aero=a=>-q*A*S.cn*Math.sin(a)*s,ctl=q*A*S.cnf*S.arm*Math.sin(d);
  if(free.checked){for(let t=0;t<dt;t+=.001){om+=(aero(ang)+ctl-.5*1.225*V*A*S.cn*(S.L*.6)**2*om)/S.J*.001;om=Math.max(-40,Math.min(40,om));ang+=om*.001}ang=Math.atan2(Math.sin(ang),Math.cos(ang));aoa.value=Math.round(ang*180/Math.PI)}
  else{ang=aoa.value*Math.PI/180;om=0}
  return{q,drag:q*A*(+$('cd').value||.6),lift:q*A*S.cn*Math.sin(ang),ff:q*A*S.cnf*Math.sin(d),moment:aero(ang)+ctl,s,d};
}
function flow(f){
  const a=lines.geometry.attributes.position,c=lines.geometry.attributes.color,{k,cg,L}=S,N=50,ca=Math.cos(ang),sa=Math.sin(ang);let v=0;
  const point=(y0,z0,x)=>{
    const station=cg+(x*ca)/k,R=S.R(station)*k,yb=y0+x*sa*(Math.abs(x)<2.5?1:0),r=Math.hypot(yb,z0)||.001;
    const near=R>0?Math.sqrt(r*r+R*R*Math.exp(-r*r))/r:1,tail=Math.max(0,x-(L-cg)*k*.7);
    const down=-(Math.sin(ang)*.5+Math.sin(f.d)*.35)*Math.min(tail,2)*Math.exp(-(y0*y0+z0*z0)*1.5);
    return[x,yb*near-x*sa*(Math.abs(x)<2.5?1:0)+down,z0*near,near-1]};
  for(const [y0,z0] of seeds)for(let i=0;i<N;i++){
    const x=((i/N*10+clock)%10)-5,p=point(y0,z0,x),n=point(y0,z0,x+.12),hot=Math.min(1,p[3]*3+Math.abs(Math.sin(ang))*(Math.abs(x)<2?1:0));
    a.setXYZ?.(v,p[0],p[1],p[2]);c.setXYZ?.(v++,.3+hot*.7,.75-hot*.4,1-hot*.8);a.setXYZ?.(v,n[0],n[1],n[2]);c.setXYZ?.(v++,.3+hot*.7,.75-hot*.4,1-hot*.8)}
  a.needsUpdate=c.needsUpdate=true;
}
let shown=0;
function frame(now){
  if(location.hash!=='#tunnel'){raf=0;return}
  const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;clock=(clock+dt*(.4+speed.value/50))%10;
  const f=physics(dt*.25);
  pivot.rotation.z=-ang;fins.forEach(m=>m.rotation.x=-f.d*Math.sin(m.rotation.y));
  flow(f);
  camera.position.set(Math.sin(phi)*Math.sin(theta),Math.cos(phi),Math.sin(phi)*Math.cos(theta)).multiplyScalar(dist);camera.lookAt(0,0,0);
  renderer.render(scene,camera);
  if(now-shown>200){shown=now;
    const margin=S.cp==null?null:f.s/S.D,ratio=S.cn*f.s?S.cnf*S.arm*Math.sin(f.d)/(S.cn*f.s):2;
    const rows=[['Dynamic pressure',f.q.toFixed(0)+' Pa'],['Drag',f.drag.toFixed(2)+' N'],['Side (lift) force',f.lift.toFixed(2)+' N'],['Fin control force',f.ff.toFixed(2)+' N'],['Turning moment',f.moment.toFixed(3)+' N·m'],['Stability margin',margin==null?'n/a':margin.toFixed(2)+' calibres'],['Settles at',margin>0&&Math.abs(ratio)<1?(Math.asin(ratio)*57.3).toFixed(1)+'°':'does not settle']];
    out.innerHTML='<table>'+rows.map(r=>`<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`).join('')+'</table>'+(Math.abs(ang)>.21?'<p style="color:var(--accent)">Past about 12° real fins can stall, so these numbers are unreliable.</p>':'')+(margin!=null&&margin<1?'<p style="color:var(--accent)">Unstable or marginal design.</p>':'');
  }
  raf=requestAnimationFrame(frame);
}
function enter(){
  tidy();
  if(location.hash!=='#tunnel'||!project.parts.some(p=>STACK.includes(p.type))||!setup())return;
  renderer.setSize(box.clientWidth,340);camera.aspect=box.clientWidth/340;camera.updateProjectionMatrix();
  build();last=performance.now();if(!raf)raf=requestAnimationFrame(frame);
}
nudge.onclick=()=>{free.checked=true;om+=6};
free.onchange=()=>{om=0};
// navigation: add the Tunnel tab and icons
const nav=document.querySelector('nav'),tab=document.createElement('button');tab.dataset.go='tunnel';tab.textContent='Tunnel';tab.onclick=()=>location.hash='tunnel';
nav.querySelector('[data-go=sim]').after(tab);nav.style.gridTemplateColumns='repeat(7,1fr)';
nav.querySelectorAll('button').forEach(b=>{const i=make2('span',icons[b.dataset.go]);i.style.cssText='display:block;font-size:1.2rem';b.prepend(i)});
addEventListener('hashchange',enter);
if(location.hash==='#tunnel')go('tunnel');
enter();
})();
