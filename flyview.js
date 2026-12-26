(()=>{
const box=document.createElement('div'),hud=document.createElement('div'),btn=$('play');
box.style.cssText='position:relative;height:420px;touch-action:none;border:1px solid var(--line);overflow:hidden';
hud.style.cssText='position:absolute;top:6px;left:8px;right:8px;white-space:pre-line;color:#fff;text-shadow:0 1px 3px #000;pointer-events:none';
$('sky').replaceWith(box);box.append(hud);
let renderer,scene,camera,rocket,flame,chute,trail,marks,t=0,last=0,id=0,theta=.2,phi=1.45,dist=14;
let axis,wind=3; // m/s, used by the animation only
const openT=r=>r.burn+Number($('delay').value);
let P,angle=0,dir=270,cutT=Infinity,cmds=[],boom=[],arrow; // degrees; wind comes FROM dir
function path(r){ // simplified 3D flight: x east, h up, z south
  const M=MOTORS[$('motor').value],A=Math.PI*r.D**2/4,cd=Number($('cd').value),rail=r.rail==null?0:Number($('rail').value)/(imperial?3.28084:1);
  const cg=(r.cg0+r.cg1)/2,s=r.cp==null?-r.D:r.cp-cg,cn=r.cn||2;
  let J=0;for(const p of project.parts){const c=centroid(p,layout().s.find(q=>q.p===p)?.x);J+=mass(p)*((c-cg)**2+(p.len||p.root||0)**2/12)}
  J+=M.total*((r.L-M.len/2-cg)**2+M.len**2/12);
  const b=dir*Math.PI/180,dx=-Math.sin(b),dz=Math.cos(b),Wx=wind*dx,Wz=wind*dz,a=angle*Math.PI/180;
  const u=[Math.sin(a)*dx,Math.cos(a),Math.sin(a)*dz],p=[0,0,0],v=[0,0,0],W=[Wx,0,Wz];let om=[0,0,0],t=0,free=false;
  const dt=.002,rows=[],cross=(q,w)=>[q[1]*w[2]-q[2]*w[1],q[2]*w[0]-q[0]*w[2],q[0]*w[1]-q[1]*w[0]];
  let ctl=[0,0,0],defl=0,ci=0,cmd=[0,0,0];
  const row=F=>rows.push({ctl:[...ctl],defl,t,F,x:p[0],h:Math.max(0,p[1]),z:p[2],v:v[1],sp:Math.hypot(...v),u:[...u]});
  for(let n=0;n<500000;n++){
    while(ci<cmds.length&&cmds[ci][0]<=t)cmd=cmds[ci++];
    const F=thrust(M.curve,t),m=r.m0-M.prop*impulse(M.curve,t)/r.I,rho=1.225*Math.pow(Math.max(.1,1-.0065*p[1]/288.15),4.256);
    const open=r.rec>0&&t>=openT(r)&&t<cutT;
    if(n%5===0)row(F);
    if(!free&&Math.hypot(...p)>=Math.max(rail,.01)){free=true;om=[0,0,-.05]}
    const rel=v.map((c,i)=>c-(free?W[i]:0)),V=Math.hypot(...rel),along=rel[0]*u[0]+rel[1]*u[1]+rel[2]*u[2];
    const wn=rel.map((c,i)=>free&&!open?c-along*u[i]:0),kn=.5*rho*V*A*cn,kd=.5*rho*V*(cd*A+(open?r.rec:0));
    const acc=u.map((c,i)=>(F*c-kn*wn[i])/m-(i===1?9.80665:0));
    if(!free){const f=Math.max(0,acc[0]*u[0]+acc[1]*u[1]+acc[2]*u[2]);u.forEach((c,i)=>acc[i]=f*c)}
    for(let i=0;i<3;i++){v[i]=(free?W[i]:0)+(rel[i]+acc[i]*dt)/(1+kd*dt/m);p[i]+=v[i]*dt}
    if(free&&!open){const tq=cross(u,wn);om=om.map((o,i)=>Math.max(-30,Math.min(30,o+(kn*s*tq[i]-kn*(r.L/3)**2*o)/J*dt)));
      ctl=[0,0,0];defl=0;
      if(fins.value==='active'&&cn>2){const fp=project.parts.find(q=>q.type==='fins'),arm=Math.abs(fp.pos+fp.root/2-cg),max=.5*rho*V*V*A*(cn-2)*arm*.175;
        const err=cross(u,[0,1,0]),want=err.map((e,i)=>J*(40*e-10*om[i])),size=Math.hypot(...want),f=size>max?max/size:1;
        if(max>0){ctl=want.map(w=>w*f);defl=10*Math.min(1,size/max);om=om.map((o,i)=>o+ctl[i]/J*dt)}}
      if(fins.value==='manual'&&cn>2&&(cmd[1]||cmd[2])){const fp=project.parts.find(q=>q.type==='fins'),max=.5*rho*V*V*A*(cn-2)*Math.abs(fp.pos+fp.root/2-cg)*.052;
        const k=cross(u,[cmd[1],0,cmd[2]]),l=Math.hypot(...k)||1;const mag=Math.min(1,Math.hypot(cmd[1],cmd[2]));ctl=k.map(c=>c/l*max*mag);defl=3*mag;om=om.map((o,i)=>o+ctl[i]/J*dt)}
      const du=cross(om,u);du.forEach((c,i)=>u[i]+=c*dt);const l=Math.hypot(...u);u.forEach((c,i)=>u[i]=c/l)}else{om=[0,0,0];ctl=[0,0,0];defl=0}
    t+=dt;if(t>.3&&p[1]<=0)break;
  }
  row(0);const xs=rows.map(q=>q.x),hit=rows.at(-1).sp;
  return{rows,time:t,hit,crash:hit>10,min:Math.min(0,...xs),max:Math.max(0,...xs)};
}
const at=time=>time>=P.time?P.rows.at(-1):P.rows[Math.max(0,Math.min(P.rows.length-1,Math.floor(time/.01)))];
const end=()=>P.time+(P.crash?3:0);
const cut=document.createElement('button');cut.textContent='Cut parachute';$('restart').after(' ',cut);
const wrap3=document.createElement('label'),inp3=document.createElement('input');inp3.type='number';inp3.value=270;
const wrap4=document.createElement('label'),fins=document.createElement('select');let finMeshes=[];
fins.append(new Option('Fixed fins','fixed'),new Option('Controllable fins (hold vertical, simulation only)','active'),new Option('Manual fins (use the joystick)','manual'));wrap4.append('Fin control',fins);
wrap3.append('Wind from (degrees: 0 north, 90 east, 180 south, 270 west)',inp3);
const wrap=document.createElement('label'),cap=document.createElement('span'),inp=document.createElement('input');
inp.type='number';inp.step='any';inp.inputMode='decimal';wrap.append(cap,inp);box.before(wrap);
const wrap2=document.createElement('label'),inp2=document.createElement('input');inp2.type='number';inp2.value=0;
wrap2.append('Launch angle from vertical (0 to 20°, downwind)',inp2);box.before(wrap2);wrap.after(wrap3,wrap4);fins.onchange=()=>inp.oninput();
function label(text){
  const cv=document.createElement('canvas');cv.width=192;cv.height=48;const c=cv.getContext('2d');
  c.font='bold 30px sans-serif';c.textAlign='center';c.lineWidth=5;c.strokeText(text,96,34);c.fillStyle='#fff';c.fillText(text,96,34);
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),sizeAttenuation:false,depthTest:false}));
  s.scale.set(.14,.035,1);return s;
}
function buildAxis(r,u){
  drop(axis);axis=new THREE.Group();scene.add(axis);
  const k=u.d[0],zs=P.rows.map(q=>-q.z);
  const line=(name,color,dir,from,to,base)=>{
    const span=Math.max(50,to-from)*k,p=10**Math.floor(Math.log10(span/4)),step=[1,2,5,10].map(m=>m*p).find(v=>v>=span/4)/k;
    const a=Math.floor(from/step)*step,b=Math.max(a+step,Math.ceil(to/step)*step),at=v=>new THREE.Vector3(...base).addScaledVector(new THREE.Vector3(...dir),v);
    axis.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([at(a),at(b)]),new THREE.LineBasicMaterial({color})));
    for(let v=a;v<=b+step/2;v+=step){mesh(new THREE.SphereGeometry(.45,8,6),color,axis,true).position.copy(at(v));
      if(Math.abs(v)>.01){const l=label(`${(v*k).toFixed(0)} ${u.d[1]}`);l.position.copy(at(v));l.position.y+=1.5;axis.add(l)}}
    const n=label(name);n.position.copy(at(b));n.position.y+=5;axis.add(n)};
  line('X east',0xff5544,[1,0,0],P.min,P.max,[0,.6,0]);
  line('Y up',0x55ff77,[0,1,0],0,r.apogee,[-7,0,0]);
  line('Z north',0x4488ff,[0,0,-1],Math.min(0,...zs),Math.max(0,...zs),[0,.6,0]);
}
const gauge=document.createElement('div'),fill=document.createElement('div'),gtext=document.createElement('span'),bar=document.createElement('div');
gauge.style.cssText='position:absolute;left:8px;right:8px;bottom:8px;pointer-events:none;color:#fff;text-shadow:0 1px 3px #000';
bar.style.cssText='height:12px;background:#0008;border:1px solid #fff;border-radius:6px;overflow:hidden';fill.style.cssText='height:100%';
bar.append(fill);gauge.append(gtext,bar);box.append(gauge);
let soft,inner,glow,smoke=[],clouds;
function tex(w,h,paint){const cv=document.createElement('canvas');cv.width=w;cv.height=h;paint(cv.getContext('2d'));return new THREE.CanvasTexture(cv)}
function puff(parent,color,opacity,add){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:soft,color,opacity,transparent:true,depthWrite:false,blending:add?THREE.AdditiveBlending:THREE.NormalBlending}));parent.add(s);return s}
function scenery(){
  scene.background=tex(4,256,c=>{const g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,'#0b3d7a');g.addColorStop(.6,'#5d9bd6');g.addColorStop(1,'#d8ecf8');c.fillStyle=g;c.fillRect(0,0,4,256)});
  scene.fog=new THREE.Fog(0xb9d3e8,200,1800);
  soft=tex(64,64,c=>{const g=c.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.5,'#fff9');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,64,64)});
  mesh(new THREE.CylinderGeometry(3,3.3,.3,32),0x6b6b6b,scene).position.y=.15;
  for(let i=0;i<150;i++){const a=i*2.4,d=22+(i*37%170),x=Math.cos(a)*d,z=Math.sin(a)*d,k=.7+(i%5)*.2;if(Math.abs(z)<12)continue;
    mesh(new THREE.CylinderGeometry(.25,.35,2,6),0x5b3a22,scene).position.set(x,1,z);
    const t=mesh(new THREE.ConeGeometry(1.7*k,5*k,8),i%3?0x2f6b35:0x3d7d3a,scene);t.position.set(x,2+2.5*k,z)}
}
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
  scenery();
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
function drop(o){if(!o)return;scene.remove(o);o.traverse(m=>{if(!m.isSprite)m.geometry?.dispose();m.material?.map?.dispose();m.material?.dispose()})}
function build(r){
  [rocket,chute,trail,marks,clouds].forEach(drop);
  clouds=new THREE.Group();scene.add(clouds);
  for(let i=0;i<60;i++){const a=i*2.4,d=60+(i*53%240),s=puff(clouds,0xffffff,.75);s.position.set(Math.cos(a)*d,r.apogee*(.25+(i*29%100)/100),Math.sin(a)*d);s.scale.set(30+i%7*6,12+i%4*3,1)}
  smoke=[...Array(90)].map(()=>puff(clouds,0xe8e8e8,0));
  P=path(r);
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
  finMeshes=body.children.filter(m=>m.geometry?.type==='ExtrudeGeometry'||m.geometry?.type==='ExtrudeBufferGeometry');
  finMeshes.forEach(m=>m.rotation.order='YXZ');
  flame=mesh(new THREE.ConeGeometry(.22,1.6,16),0xffb547,rocket,true);flame.rotation.x=Math.PI;
  inner=mesh(new THREE.ConeGeometry(.11,1,12),0xfff6c0,rocket,true);inner.rotation.x=Math.PI;
  glow=puff(rocket,0xff8a20,.9,true);
  chute=new THREE.Group();scene.add(chute);
  if(project.parts.some(p=>p.type==='chute')){
    for(let i=0;i<12;i++)mesh(new THREE.SphereGeometry(2,4,12,i*Math.PI/6,Math.PI/6,0,Math.PI/2),i%2?0xffffff:0xe63946,chute).position.y=5;
    const v=[];for(let i=0;i<8;i++){const a=i*Math.PI/4;v.push(0,2,0,2*Math.cos(a),5,2*Math.sin(a))}
    chute.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(v,3)),new THREE.LineBasicMaterial()));
  }else mesh(new THREE.PlaneGeometry(.5,5),0xf08ab0,chute).position.y=4.5;
  const pts=[];for(let i=0;i<=400;i++){const x=P.rows[Math.floor(i/400*(P.rows.length-1))];pts.push(x.x,x.h,x.z)}
  trail=new THREE.Line(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pts,3)),new THREE.LineBasicMaterial({color:0xdddddd}));scene.add(trail);
  buildAxis(r,lastSim[1]);
  boom=[...Array(70)].map((_,i)=>puff(clouds,[0xffffcc,0xffaa22,0xff4411,0x555555][i?1+i%3:0],1,i%3!==2));
  drop(arrow);const b=dir*Math.PI/180;arrow=new THREE.Group();scene.add(arrow);
  if(wind>0){arrow.add(new THREE.ArrowHelper(new THREE.Vector3(-Math.sin(b),0,Math.cos(b)),new THREE.Vector3(-8,1,8),8,0x00e5ff,3,2));
    const w=label('Wind');w.position.set(-8,3,8);arrow.add(w)}
  const north=label('N');north.position.set(0,3,-30);arrow.add(north);
  marks=new THREE.Group();scene.add(marks); // a ring every tenth of apogee shows speed
  for(let i=1;i<=10;i++){const m=mesh(new THREE.TorusGeometry(6,.08,6,48),i===10?0xffb547:0xbcd4ea,marks,true);m.rotation.x=Math.PI/2;m.position.y=r.apogee*i/10}
}
function paint(){
  if(!renderer||!rocket)return;
  const [r,un]=lastSim,x=at(t),done=t>=P.time,e=t-P.time,h=x.h;
  const open=r.rec>0&&t>=openT(r)&&t<cutT&&!done;
  cut.disabled=!open;
  rocket.visible=!(done&&P.crash);rocket.position.set(x.x,h+2,x.z);
  if(open)rocket.rotation.set(0,0,.12*Math.sin(t*2.2));else rocket.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...x.u));
  const local=new THREE.Vector3(...x.ctl).applyQuaternion(rocket.quaternion.clone().invert()).normalize();
  finMeshes.forEach(m=>{const a=m.rotation.y,d=local.x*Math.cos(a)-local.z*Math.sin(a);m.rotation.x=(d||0)*x.defl*Math.PI/180*2});
  flame.visible=x.F>0;flame.scale.y=.7+Math.min(1,x.F/20)+.2*Math.sin(t*60);flame.position.y=-2-.8*flame.scale.y;
  inner.visible=glow.visible=flame.visible;inner.scale.y=flame.scale.y;inner.position.y=-2-.5*flame.scale.y;
  glow.position.y=-2.4;glow.scale.setScalar(1.6+.4*Math.sin(t*47));
  if(t>cutT){const c=at(cutT),age=t-cutT,b=dir*Math.PI/180;
    chute.visible=true;chute.position.set(c.x-wind*Math.sin(b)*age,Math.max(-2,c.h+2-3*age),c.z+wind*Math.cos(b)*age);chute.rotation.z=.5*Math.sin(age*3)}
  else{chute.visible=open;chute.position.set(x.x,h+2,x.z);chute.rotation.z=.07*Math.sin(t*2.2)}
  smoke.forEach((s,i)=>{const born=i/smoke.length*r.burn,age=t-born;s.visible=age>0&&age<8;if(!s.visible)return;
    const q=at(born);s.position.set(q.x+Math.sin(i*7)*age*.4,Math.max(.5,q.h-1),q.z+Math.cos(i*5)*age*.4);s.scale.setScalar(1.5+age*1.6);s.material.opacity=.65*(1-age/8)});
  boom.forEach((s,i)=>{s.visible=done&&P.crash&&e<3;if(!s.visible)return;
    const a=i*2.4,sp=3+i%9*1.5,up=4+i*7%13;
    s.position.set(x.x+Math.cos(a)*sp*e,Math.max(.3,1+up*e-6*e*e),x.z+Math.sin(a)*sp*e);
    s.scale.setScalar((i?1+i%4:14)*(.6+e*(i?1.2:2)));s.material.opacity=Math.max(0,1-e/(i?3:.6))});
  const M=MOTORS[$('motor').value],left=Math.max(0,1-impulse(M.curve,t)/r.I);
  gtext.textContent=`Propellant left ${(left*100).toFixed(0)}%, ${show(M.prop*left,'mass')} ${unit('mass')}`;
  fill.style.width=left*100+'%';fill.style.background=left>.5?'#4cd964':left>.2?'#ffb547':'#ff5544';
  trail.geometry.setDrawRange(0,Math.min(401,Math.floor(t/P.time*400)+1));
  camera.position.set(Math.sin(phi)*Math.sin(theta),Math.cos(phi),Math.sin(phi)*Math.cos(theta)).multiplyScalar(done&&P.crash?Math.max(dist,35):dist).add(new THREE.Vector3(x.x,h+2,x.z));
  camera.position.y=Math.max(.5,camera.position.y);camera.lookAt(x.x,h+3,x.z);
  renderer.render(scene,camera);
  const phase=done?(P.crash?'CRASH':'Landed')+` at ${(P.hit*un.v[0]).toFixed(1)} ${un.v[1]}`:x.F>0?'Boost':x.v>0?'Coast':open?'Descent with recovery':t>cutT?'Parachute cut':'Falling';
  hud.textContent=`${phase}   t ${Math.min(t,P.time).toFixed(1)} s\nAltitude ${(h*un.d[0]).toFixed(0)} ${un.d[1]}   speed ${(x.sp*un.v[0]).toFixed(1)} ${un.v[1]}\nX (east) ${(x.x*un.d[0]).toFixed(0)}, north ${(-x.z*un.d[0]).toFixed(0)} ${un.d[1]}`+(fins.value!=='fixed'?`\nFin deflection ${x.defl.toFixed(1)}°`:'')+(r.cp==null||(r.cp-r.cg0)/r.D<1?'\nUnstable design: a real flight would not be straight.':'');
}
function stop(){cancelAnimationFrame(id);id=0;btn.textContent='Launch'}
function frame(now){
  if(location.hash!=='#sim'){stop();return}
  t=Math.min(end(),t+Math.max(0,Math.min(.1,(now-last)/1000))*$('speed').value);last=now;paint();
  if(t<end())id=requestAnimationFrame(frame);else stop();
}
btn.onclick=()=>{
  if(id){stop();btn.textContent='Resume';return}
  if(t>=end()){t=0;if(cutT<Infinity||cmds.length){cutT=Infinity,cmds=[];build(lastSim[0])}}
  box.scrollIntoView({block:'center'});
  btn.textContent='Pause';last=performance.now();id=requestAnimationFrame(frame);
};
$('restart').onclick=()=>{stop();t=0;cutT=Infinity,cmds=[];build(lastSim[0]);paint()};
cut.onclick=()=>{cutT=t;build(lastSim[0]);paint()};
const pad=document.createElement('div');pad.style.cssText='margin:8px 0;user-select:none;-webkit-user-select:none';
function steer(x,z){
  if(!id||fins.value!=='manual')return;
  cmds=cmds.filter(c=>c[0]<t);cmds.push([t,x,z]);P=path(lastSim[0]);
  const a=trail.geometry.attributes.position;
  for(let i=0;i<=400;i++){const q=P.rows[Math.floor(i/400*(P.rows.length-1))];a.setXYZ(i,q.x,q.h,q.z)}
  a.needsUpdate=true;trail.frustumCulled=false;buildAxis(...lastSim);
}
const stick=document.createElement('div'),knob=document.createElement('div');
stick.style.cssText='position:relative;width:160px;height:160px;margin:12px auto;border-radius:50%;border:2px solid var(--line);background:var(--panel);touch-action:none';
knob.style.cssText='position:absolute;left:50px;top:50px;width:56px;height:56px;border-radius:50%;background:var(--accent);pointer-events:none';
for(const [text,pos] of [['N','top:2px;left:73px'],['S','bottom:2px;left:74px'],['W','left:6px;top:68px'],['E','right:7px;top:68px']]){const m=document.createElement('span');m.textContent=text;m.style.cssText='position:absolute;'+pos;stick.append(m)}
stick.append(knob);pad.append(stick);
let held=null,sent='0,0';
function send(x,z){const q=v=>Math.round(v*4)/4,key=q(x)+','+q(z);if(key!==sent&&id){sent=key;steer(q(x),q(z))}}
function move(e){
  if(e.pointerId!==held)return;
  const r=stick.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/52,z=(e.clientY-r.top-r.height/2)/52;
  const l=Math.hypot(x,z);if(l>1){x/=l;z/=l}
  knob.style.transform=`translate(${x*50}px,${z*50}px)`;send(x,z);
}
const release=e=>{if(e.pointerId!==held)return;held=null;knob.style.transform='';send(0,0);sent='0,0'};
stick.onpointerdown=e=>{held=e.pointerId;sent='0,0';stick.setPointerCapture(held);move(e)};
stick.onpointermove=move;stick.onpointerup=stick.onpointercancel=release;stick.oncontextmenu=e=>e.preventDefault();
box.after(pad);pad.hidden=true;
fins.addEventListener('change',()=>{pad.hidden=fins.value!=='manual';if(!pad.hidden)$('speed').value='0.25'});
const base=graphs;
addEventListener('error',e=>toast('App error: '+e.message));
graphs=(r,u)=>{
  base(r,u);if(!r)return;stop();t=0;cutT=Infinity,cmds=[];cut.disabled=true;
  cap.textContent=`Wind speed for animation (${u.v[1]}), version 16`;inp.value=+(wind*u.v[0]).toFixed(1);$('fly').hidden=false;
  const ok=flies(r)&&setup();btn.disabled=$('restart').disabled=!ok;
  if(renderer)renderer.domElement.hidden=!ok;
  gauge.hidden=!ok;
  if(!flies(r)){hud.textContent=`This design cannot fly on this motor.\nLiftoff mass: ${show(r.m0,'mass')} ${unit('mass')}.\nChoose a stronger motor or reduce mass.`;return}
  if(!ok)return;
  renderer.setSize(box.clientWidth,420);camera.aspect=box.clientWidth/420;camera.updateProjectionMatrix();
  build(r);paint();
};
inp2.oninput=()=>{const v=Number(inp2.value);if(!(v>=0&&v<=20)){toast('Angle must be 0 to 20 degrees');return}angle=v;inp.oninput()};
inp3.oninput=()=>{const v=Number(inp3.value);if(!(v>=0&&v<360)){toast('Direction must be 0 to 359');return}dir=v;inp.oninput()};
inp.oninput=()=>{const v=inp.value/lastSim[1].v[0];if(!(v>=0&&v<=15)){toast('Wind must be 0 to 15 m/s (49 ft/s)');return}wind=v;stop();t=0;cutT=Infinity,cmds=[];if(renderer&&flies(lastSim[0])){build(lastSim[0]);paint()}};
})();
