(()=>{
const box=document.createElement('div'),hud=document.createElement('div'),btn=$('play');
box.style.cssText='position:relative;height:420px;touch-action:none;border:1px solid var(--line);overflow:hidden';
hud.style.cssText='position:absolute;top:6px;left:8px;right:8px;white-space:pre-line;color:#fff;text-shadow:0 1px 3px #000;pointer-events:none';
$('sky').replaceWith(box);box.append(hud);
let renderer,scene,camera,rocket,flame,chute,trail,marks,t=0,last=0,id=0,theta=.5,phi=1.45,dist=14;
const flies=r=>r.liftoff&&r.apogee>=2;
const mesh=(g,color,parent,basic)=>{const m=new THREE.Mesh(g,new(basic?THREE.MeshBasicMaterial:THREE.MeshStandardMaterial)({color,side:THREE.DoubleSide}));parent.add(m);return m};
function setup(){
  if(renderer)return true;
  try{renderer=new THREE.WebGLRenderer({antialias:true})}catch{hud.textContent='3D needs WebGL and the Three.js library. Go online once, then reload.';return false}
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));box.prepend(renderer.domElement);
  scene=new THREE.Scene();scene.background=new THREE.Color(0x3f6f9f);
  camera=new THREE.PerspectiveCamera(45,1,.1,20000);
  const sun=new THREE.DirectionalLight(0xffffff,.7);sun.position.set(3,5,4);
  scene.add(sun,new THREE.HemisphereLight(0xffffff,0x334433,.7));
  mesh(new THREE.PlaneGeometry(4000,4000),0x3c6b45,scene).rotation.x=-Math.PI/2;
  const grid=new THREE.GridHelper(400,80,0x9fc0a0,0x598760);grid.position.y=.05;scene.add(grid);
  mesh(new THREE.CylinderGeometry(.05,.05,5,8),0x888888,scene).position.set(-.8,2.5,0);
  const pts=new Map();
  box.onpointerdown=e=>{box.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY])};
  box.onpointerup=box.onpointercancel=e=>pts.delete(e.pointerId);
  box.onpointermove=e=>{
    const o=pts.get(e.pointerId);if(!o)return;
    const gap=()=>{const[a,b]=[...pts.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])},before=pts.size===2&&gap();
    pts.set(e.pointerId,[e.clientX,e.clientY]);
    if(pts.size===1){theta-=(e.clientX-o[0])*.01;phi=Math.max(.2,Math.min(2.6,phi-(e.clientY-o[1])*.01))}
    else if(before)dist=Math.max(6,Math.min(80,dist*before/(gap()||1)));
    paint();
  };
  return true;
}
function drop(o){if(!o)return;scene.remove(o);o.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})}
function build(r){
  [rocket,chute,trail,marks].forEach(drop);
  const {s,L}=layout(),k=4/L;
  rocket=new THREE.Group();scene.add(rocket);
  const body=new THREE.Group();body.scale.setScalar(k);body.position.y=-2;rocket.add(body);
  for(const {p,x} of s){
    if(p.type==='nose')mesh(new THREE.LatheGeometry([...Array(25)].map((_,i)=>new THREE.Vector2(radius(p,p.len*i/24),-p.len*i/24)),32),0xe06c55,body).position.y=L-x;
    else mesh(new THREE.CylinderGeometry(p.dia/2,p.dia/2,p.len,32),p.type==='payload'?0x6fb3d9:0xdfe7ee,body).position.y=L-x-p.len/2;
  }
  for(const p of project.parts.filter(p=>p.type==='fins')){
    const q=s.find(q=>p.pos>=q.x&&p.pos<=q.x+q.p.len)||s.at(-1),R=q.p.dia/2;
    const pts=p.shape==='elliptical'?[...Array(17)].map((_,i)=>[p.root/2*(1-Math.cos(Math.PI*i/16)),p.span*Math.sin(Math.PI*i/16)]):finPoints(p);
    const geo=new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a,h])=>new THREE.Vector2(R+h,-a))),{depth:p.thk,bevelEnabled:false});
    geo.translate(0,0,-p.thk/2);
    for(let i=0;i<p.count;i++){const m=mesh(i?geo.clone():geo,0xf2c14e,body);m.position.y=L-p.pos;m.rotation.y=2*Math.PI*i/p.count}
  }
  flame=mesh(new THREE.ConeGeometry(.22,1.6,16),0xffb547,rocket,true);flame.rotation.x=Math.PI;
  chute=new THREE.Group();scene.add(chute);
  if(project.parts.some(p=>p.type==='chute')){
    mesh(new THREE.SphereGeometry(2,24,12,0,Math.PI*2,0,Math.PI/2),0xf08ab0,chute).position.y=5;
    const v=[];for(let i=0;i<8;i++){const a=i*Math.PI/4;v.push(0,2,0,2*Math.cos(a),5,2*Math.sin(a))}
    chute.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3)),new THREE.LineBasicMaterial()));
  }else mesh(new THREE.PlaneGeometry(.5,5),0xf08ab0,chute).position.y=4.5;
  const path=[];for(let i=0;i<=400;i++){const x=r.rows[Math.floor(i/400*(r.rows.length-1))];path.push(0,Math.max(0,x.h),0)}
  trail=new THREE.Line(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(path,3)),new THREE.LineBasicMaterial({color:0xdddddd}));scene.add(trail);
  marks=new THREE.Group();scene.add(marks); // a ring every tenth of apogee shows speed
  for(let i=1;i<=10;i++){const m=mesh(new THREE.TorusGeometry(6,.08,6,48),i===10?0xffb547:0xbcd4ea,marks,true);m.rotation.x=Math.PI/2;m.position.y=r.apogee*i/10}
}
function paint(){
  if(!renderer||!rocket)return;
  const [r,u]=lastSim,x=r.rows[Math.max(0,Math.min(r.rows.length-1,Math.floor(t/.005)))],done=t>=r.time-.01;
  const h=Math.max(0,x.h),open=r.rec>0&&t>=r.burn+Number($('delay').value);
  rocket.position.y=h+2;rocket.rotation.z=!open&&x.v<0&&!done?Math.PI:0;
  flame.visible=x.F>0;flame.scale.y=.7+Math.min(1,x.F/20)+.2*Math.sin(t*60);flame.position.y=-2-.8*flame.scale.y;
  chute.visible=open&&!done;chute.position.y=h+2;
  trail.geometry.setDrawRange(0,Math.min(401,Math.floor(t/r.time*400)+1));
  camera.position.set(Math.sin(phi)*Math.sin(theta),Math.cos(phi),Math.sin(phi)*Math.cos(theta)).multiplyScalar(dist).add(rocket.position);
  camera.position.y=Math.max(.5,camera.position.y);camera.lookAt(0,h+3,0);
  renderer.render(scene,camera);
  const phase=done?'Landed':x.F>0?'Boost':x.v>0?'Coast':open?'Descent with recovery':'Falling';
  hud.textContent=`${phase}   t ${t.toFixed(1)} s\nAltitude ${(h*u.d[0]).toFixed(0)} ${u.d[1]}   speed ${(Math.abs(x.v)*u.v[0]).toFixed(1)} ${u.v[1]}`+(r.cp==null||(r.cp-r.cg0)/r.D<1?'\nUnstable design: a real flight would not be straight.':'');
}
function stop(){cancelAnimationFrame(id);id=0;btn.textContent='Launch'}
function frame(now){
  if(location.hash!=='#sim'){stop();return}
  const r=lastSim[0];
  t=Math.min(r.time,t+Math.max(0,Math.min(.1,(now-last)/1000))*$('speed').value);last=now;paint();
  if(t<r.time)id=requestAnimationFrame(frame);else stop();
}
btn.onclick=()=>{
  if(id){stop();btn.textContent='Resume';return}
  if(t>=lastSim[0].time)t=0;
  box.scrollIntoView({block:'center'});
  btn.textContent='Pause';last=performance.now();id=requestAnimationFrame(frame);
};
$('restart').onclick=()=>{stop();t=0;paint()};
const base=graphs;
addEventListener('error',e=>toast('App error: '+e.message));
graphs=(r,u)=>{
  base(r,u);if(!r)return;stop();t=0;$('fly').hidden=false;
  const ok=flies(r)&&setup();btn.disabled=$('restart').disabled=!ok;
  if(renderer)renderer.domElement.hidden=!ok;
  if(!flies(r)){hud.textContent=`This design cannot fly on this motor.\nLiftoff mass: ${show(r.m0,'mass')} ${unit('mass')}.\nChoose a stronger motor or reduce mass.`;return}
  if(!ok)return;
  renderer.setSize(box.clientWidth,420);camera.aspect=box.clientWidth/420;camera.updateProjectionMatrix();
  build(r);paint();
};
})();
