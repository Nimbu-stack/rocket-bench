(()=>{
const box=document.createElement('div'),hud=document.createElement('div'),btn=$('play');
box.style.cssText='position:relative;height:420px;touch-action:none;border:1px solid var(--line);overflow:hidden';
hud.style.cssText='position:absolute;top:6px;left:8px;right:8px;white-space:pre-line;color:#fff;text-shadow:0 1px 3px #000;pointer-events:none';
$('sky').replaceWith(box);box.append(hud);
let renderer,scene,camera,rocket,flame,chute,trail,marks,t=0,last=0,id=0,theta=.2,phi=1.62,dist=11;
let axis,wind=3; // m/s, used by the animation only
const openT=r=>r.openAt;
let blowT=Infinity; // booster detached while its motor was burning
const relit=r=>Math.min(Infinity,...staging.fire.filter(x=>x>r.openAt)); // firing again throws the canopy off
let P,angle=0,dir=270,cutT=Infinity,cmds=[],boom=[],arrow; // degrees; wind comes FROM dir
const SAFE=10; // m/s: a harder hit damages the rocket, so it cannot relaunch
function path(r){
  let flown=false,motorHit=false; // simplified 3D flight: x east, h up, z south
  const M=MOTORS[$('motor').value],A=Math.PI*r.D**2/4,cd=Number($('cd').value),rail=r.rail==null?0:Number($('rail').value)/(imperial?3.28084:1);
  const cg=(r.cg0+r.cg1)/2,s=r.cp==null?-r.D:r.cp-cg,cn=r.cn||2;
  let J=0;for(const p of project.parts){const c=centroid(p,layout().s.find(q=>q.p===p)?.x);J+=mass(p)*((c-cg)**2+(p.len||p.root||0)**2/12)}
  J+=M.total*((r.L-M.len/2-cg)**2+M.len**2/12);
  const b=dir*Math.PI/180,dx=-Math.sin(b),dz=Math.cos(b),Wx=wind*dx,Wz=wind*dz,a=angle*Math.PI/180;
  const u=[Math.sin(a)*dx,Math.cos(a),Math.sin(a)*dz],p=[0,0,0],v=[0,0,0],W=[Wx,0,Wz];let om=[0,0,0],t=0,free=false;
  const dt=.002,rows=[],cross=(q,w)=>[q[1]*w[2]-q[2]*w[1],q[2]*w[0]-q[0]*w[2],q[0]*w[1]-q[1]*w[0]];
  let ctl=[0,0,0],defl=0,ci=0,cmd=[0,0,0];
  const row=F=>rows.push({ctl:[...ctl],defl,t,F,x:p[0],h:Math.max(0,p[1]),z:p[2],v:v[1],sp:Math.hypot(...v),w:Math.hypot(W[0],W[2]),wx:W[0],wz:W[2],ma:Math.hypot(...v)/airAt(p[1]).a,u:[...u]});
  for(let n=0;n<500000;n++){
    while(ci<cmds.length&&cmds[ci][0]<=t)cmd=cmds[ci++];
    const R=r.rows[Math.floor(t/.005)],F=R?R.F:0,m=(R||r.rows.at(-1)).m,sky2=airAt(p[1]),rho=sky2.rho,gw=windAt(wind,p[1],t);
    W[0]=-Math.sin(b+gw.turn)*gw.v;W[2]=Math.cos(b+gw.turn)*gw.v;
    const open=r.rec>0&&t>=openT(r)&&t<cutT&&t<relit(r);
    if(n%5===0)row(F);
    if(!free&&Math.hypot(...p)>=Math.max(rail,.01)){free=true;om=[0,0,-.05]}
    const rel=v.map((c,i)=>c-(free?W[i]:0)),V=Math.hypot(...rel),along=rel[0]*u[0]+rel[1]*u[1]+rel[2]*u[2];
    const wn=rel.map((c,i)=>free&&!open?c-along*u[i]:0),kn=.5*rho*V*A*cn,kd=.5*rho*V*(cd*A*machCd(V/sky2.a)+(open?r.rec:0));
    const stall=Math.min(1,.17*V/(Math.hypot(...wn)||1));
    const acc=u.map((c,i)=>(F*c-kn*stall*wn[i])/m-(i===1?9.80665:0));
    if(!free){const f=Math.max(0,acc[0]*u[0]+acc[1]*u[1]+acc[2]*u[2]);u.forEach((c,i)=>acc[i]=f*c)}
    for(let i=0;i<3;i++){v[i]=(free?W[i]:0)+(rel[i]+acc[i]*dt)/(1+kd*dt/m);p[i]+=v[i]*dt}
    if(free&&!open){const tq=cross(u,wn);om=om.map((o,i)=>Math.max(-30,Math.min(30,o+(kn*s*tq[i]-kn*(r.L*.6)**2*o)/J*dt)));
      ctl=[0,0,0];defl=0;
      if(fins.value==='active'&&cn>2){const fp=project.parts.find(q=>q.type==='fins'),arm=Math.abs(fp.pos+fp.root/2-cg),max=.5*rho*V*V*A*(cn-2)*arm*.175;
        const err=cross(u,[0,1,0]),want=err.map((e,i)=>J*(40*e-10*om[i])),size=Math.hypot(...want),f=size>max?max/size:1;
        if(max>0){ctl=want.map(w=>w*f);defl=10*Math.min(1,size/max);om=om.map((o,i)=>o+ctl[i]/J*dt)}}
      if(fins.value==='manual'&&cn>2&&(F>0||cmd[1]||cmd[2])){ // stick picks a tilt (up to 30 degrees); fins ease toward it
        const fp=project.parts.find(q=>q.type==='fins'),auth=.5*rho*V*V*A*(cn-2)*Math.abs(fp.pos+fp.root/2-cg);
        const mag=Math.min(1,Math.hypot(cmd[1],cmd[2])),b=mag*.52,n=Math.hypot(cmd[1],cmd[2])||1;
        let T=[Math.sin(b)*cmd[1]/n,Math.cos(b),Math.sin(b)*cmd[2]/n];
        if(F<=0){const q=rel.map((c,i)=>c/(V||1)+[cmd[1],0,cmd[2]][i]*.5),l=Math.hypot(...q)||1;T=q.map(c=>c/l)} // coasting: bend the flight path
        const e=cross(u,T),d=e.map((c,i)=>c-.01*om[i]),l=Math.hypot(...d),f=l>.07?.07/l:1;
        ctl=d.map(c=>c*f*auth);defl=Math.min(.07,l)*57.3;om=om.map((o,i)=>o+ctl[i]/J*dt)}
      const du=cross(om,u);du.forEach((c,i)=>u[i]+=c*dt);const l=Math.hypot(...u);u.forEach((c,i)=>u[i]=c/l)}else{om=[0,0,0];ctl=[0,0,0];defl=0}
    t+=dt;if(p[1]>1)flown=true;
    if(t>.3&&p[1]<=0){
      if(flown&&(F>0||Math.hypot(...v)>SAFE)){motorHit=F>0;break} // too hard, or under power: no bounce
      if(!staging.fire.some((x,i)=>x<Infinity&&x+r.burns[i+1]>t)&&!(F>0&&!flown))break;
      p[1]=0;v.fill(0);om=[0,0,0];u.splice(0,3,0,1,0);flown=false} // safe landing: wait upright for the next stage
  }
  row(0);const xs=rows.map(q=>q.x),hit=rows.at(-1).sp;
  const fuel=(r.rows[Math.floor(t/.005)]?.p??0)>.001,underChute=r.rec>0&&t>=openT(r)&&t<cutT,crash=motorHit||hit>limit;
  return{rows,time:t,hit,crash,motorHit,fuel:fuel||motorHit,stuck:!crash&&!underChute&&(!fuel||hit>SAFE),min:Math.min(0,...xs),max:Math.max(0,...xs)};
}
const at=time=>time>=P.time?P.rows.at(-1):P.rows[Math.max(0,Math.min(P.rows.length-1,Math.floor(time/.01)))];
let limit=40,crater; // m/s
const wrap5=document.createElement('label'),inp5=document.createElement('input');inp5.type='number';inp5.value=limit;
wrap5.append('Rocket explodes if it hits faster than (m/s)',inp5);box.before(wrap5);
inp5.oninput=()=>{const v=inp5.value/lastSim[1].v[0];if(!(v>=4.9&&v<=300)){toast('Use 5 to 300 m/s (17 to 984 ft/s)');return}limit=v;inp.oninput()};
const end=()=>P.time+(land.value==='Ocean'?7:P.crash?3:0);
let tower,drops=[];
const tailAt=time=>drops.reduce((y,d)=>time>d.at?d.tail:y,-2); // drops are in separation order
function buildTower(){ // two holding arms and a supply cable, released at liftoff
  drop(tower);tower=new THREE.Group();scene.add(tower);
  const {s,L}=layout(),R=Math.max(...s.map(q=>q.p.dia))/2*4/L,reach=2.8-R;
  const beam=(w,h,d,color,parent,x,y)=>{const m=mesh(new THREE.BoxGeometry(w,h,d),color,parent);m.position.set(x,y,0);return m};
  beam(.35,5.4,.35,0xb03a2e,tower,-2.9,2.7);
  tower.userData.arms=[1.1,3.1].map(y=>{const g=new THREE.Group();g.position.set(-2.8,y,0);tower.add(g);beam(reach,.14,.14,0xd8d8d8,g,reach/2,0);beam(.12,.3,R*2.4,0x333333,g,reach,0);return g});
  const cable=new THREE.Group();cable.position.set(-2.8,4.4,0);tower.add(cable);tower.userData.cable=cable;
  cable.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0),new THREE.Vector3(reach*.5,-1.7,0),new THREE.Vector3(reach,-2,0)]),new THREE.LineBasicMaterial({color:0x111111})));
  beam(.18,.18,.18,0xffb547,cable,reach,-2);
}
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
const WEATHER={ // sky top/mid/horizon, sun colour, sun power, fill light, fog distance, cloud colour, cloud groups
 'Sunset':['#24386b','#c9809f','#ffbe75',0xffa35c,1.4,.55,2600,0xffc4a8,22],
 'Clear day':['#1553a8','#6fafea','#dbeeff',0xfff4e0,1.2,.7,3200,0xffffff,14],
 'Cloudy':['#59687a','#8d9bab','#c5ccd4',0xdde4ee,.5,.8,1500,0xc9d0d9,45],
 'Rain':['#232b36','#46525f','#77818c',0x9fb0c4,.35,.6,700,0x596270,45],
 'Snow':['#7f8da0','#b7c2d0','#e6ebf1',0xeef4ff,.55,.85,800,0xdde3ea,30],
 'Night':['#02040c','#0b1430','#1d2c55',0x9db8ff,.45,.25,2200,0x33405c,10]};
const LAND={Meadow:0x4f8a46,Mountains:0x52644a,Desert:0xd2a265,Ocean:0x145b7a,City:0x565d66};
const pick=(title,obj)=>{const l=document.createElement('label'),e=document.createElement('select');e.append(...Object.keys(obj).map(k=>new Option(k)));l.append(title,e);box.before(l);e.onchange=()=>{if(!renderer)return;scenery();if(rocket){build(lastSim[0]);paint()}};return e};
const land=pick('Terrain',LAND),sky=pick('Weather (looks only)',WEATHER);
let world,dome,fall,fallData=[];
const rnd=i=>(Math.sin(i*91.7)*43758.5%1+1)%1;
const shape=(geo,color,x,y,z,o={})=>{const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.9,flatShading:true,...o}));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;world.add(m);return m};
function scenery(){
  drop(world);world=new THREE.Group();scene.add(world);
  const [top,mid,low,sc,sp,hp,far,,]=WEATHER[sky.value],T=land.value,night=sky.value==='Night';
  scene.fog=new THREE.Fog(new THREE.Color(low),far*.15,far);
  dome=new THREE.Mesh(new THREE.SphereGeometry(5000,32,20),new THREE.MeshBasicMaterial({side:THREE.BackSide,fog:false,depthWrite:false,map:tex(4,512,c=>{const g=c.createLinearGradient(0,0,0,512);g.addColorStop(0,top);g.addColorStop(.36,mid);g.addColorStop(.5,low);g.addColorStop(1,low);c.fillStyle=g;c.fillRect(0,0,4,512)})}));world.add(dome);
  const sun=new THREE.DirectionalLight(sc,sp);sun.position.set(-30,sky.value==='Sunset'?25:60,-35);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-30,right:30,top:30,bottom:-30,far:200});sun.shadow.bias=-.001;world.add(sun,new THREE.HemisphereLight(new THREE.Color(mid),LAND[T],hp));
  if(!['Cloudy','Rain','Snow'].includes(sky.value))for(const [w,h,o] of [[1100,1100,.9],[380,380,1],[3400,60,.5]]){ // sun, halo, lens streak
    const f=puff(dome,sc,o,true);f.material.fog=false;f.position.set(-2900,sky.value==='Sunset'?500:1600,-3600);f.scale.set(w,h,1)}
  shape(new THREE.PlaneGeometry(9000,9000),sky.value==='Snow'&&T!=='Ocean'?0xe8edf2:LAND[T],0,0,0,T==='Ocean'?{metalness:.7,roughness:.18}:{}).rotation.x=-Math.PI/2;
  const ground=world.children.at(-1);ground.receiveShadow=true;ground.material.flatShading=false;
  const speckle=tex(256,256,c=>{c.fillStyle='#ddd';c.fillRect(0,0,256,256);for(let i=0;i<5000;i++){const v=Math.floor(150+rnd(i)*105);c.fillStyle=`rgb(${v},${v},${v})`;const r=1+rnd(i+2)*4;c.fillRect(rnd(i+4)*256,rnd(i+8)*256,r,r)}});
  speckle.wrapS=speckle.wrapT=THREE.RepeatWrapping;speckle.repeat.set(300,300);
  if(T==='Ocean'){ground.material.bumpMap=speckle;ground.material.bumpScale=.8;ripple=speckle}else{ground.material.map=speckle;ripple=null}
  try{const pm=new THREE.PMREMGenerator(renderer);scene.environment?.dispose?.();scene.environment=pm.fromEquirectangular(dome.material.map).texture;pm.dispose()}catch{} // reflections are optional
  shape(new THREE.CylinderGeometry(4,4.4,.4,32),0x6b6b70,0,.2,0,{metalness:.4,roughness:.5});
  const windows=T==='City'&&tex(64,128,c=>{c.fillStyle='#6d7b8c';c.fillRect(0,0,64,128);for(let y=4;y<128;y+=10)for(let x=4;x<64;x+=12){c.fillStyle=rnd(x*y)>(night?.45:.8)?'#ffdf8a':'#2b3a4d';c.fillRect(x,y,8,6)}});
  for(let i=0;i<190;i++){
    const a=rnd(i)*6.283,near=30+rnd(i+500)*260,away=350+rnd(i+900)*600,k=.6+rnd(i+77),X=d=>Math.cos(a)*d,Z=d=>Math.sin(a)*d;
    if(T==='Meadow'||T==='Mountains'){
      if(i<130){shape(new THREE.CylinderGeometry(.25,.4,2,5),0x54361f,X(near),1,Z(near));shape(new THREE.ConeGeometry(2*k,6*k,7),sky.value==='Snow'?0x9fb5a8:i%3?0x245c31:0x3f7a35,X(near),2+3*k,Z(near))}
      else{const h=T==='Meadow'?25*k:190*k;shape(new THREE.ConeGeometry(h*1.3,h,7),T==='Meadow'?0x457a3f:0x6b6570,X(away),h/2,Z(away));if(T==='Mountains')shape(new THREE.ConeGeometry(h*.4,h*.31,7),0xf4f7fb,X(away),h*.85,Z(away))}
    }else if(T==='Desert'){
      if(i<60)shape(new THREE.CylinderGeometry(.5*k,.6*k,5*k,7),0x3f7a4a,X(near),2.5*k,Z(near));
      else if(i<100){const h=60*k;shape(new THREE.CylinderGeometry(35*k,55*k,h,8),i%2?0xa85a38:0xbd7045,X(away),h/2,Z(away))}
    }else if(T==='City'){
      if(i<150){const d=70+rnd(i+3)*420,h=12+rnd(i+9)**3*110;shape(new THREE.BoxGeometry(14*k,h,14*k),0xffffff,X(d),h/2,Z(d),{map:windows.clone(),metalness:.3,roughness:.35});world.children.at(-1).material.map.needsUpdate=true}
    }else if(i<14){shape(new THREE.ConeGeometry(50*k,28*k,9),0x3d6b45,X(away),12*k,Z(away))}
  }
  fall=null;const kind=sky.value,count=kind==='Rain'?900:kind==='Snow'?800:night?600:0;
  if(count){fallData=[...Array(count)].map((_,i)=>[(rnd(i)-.5)*80,rnd(i+1)*60,(rnd(i+2)-.5)*80]);
    const n=kind==='Rain'?2:1,geo=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(count*n*3),3));
    if(night){fallData.forEach((p,i)=>{const a=rnd(i+4)*6.283,y=.1+rnd(i+5)*.9,c=Math.sqrt(1-y*y)*4000;geo.attributes.position.setXYZ?.(i,Math.cos(a)*c,y*4000,Math.sin(a)*c)});
      dome.add(new THREE.Points(geo,new THREE.PointsMaterial({color:0xffffff,size:2,sizeAttenuation:false,fog:false})))}
    else{fall=n===2?new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0xaac4e6,transparent:true,opacity:.6})):new THREE.Points(geo,new THREE.PointsMaterial({color:0xffffff,size:.25}));fall.frustumCulled=false;world.add(fall)}}
}
let ripple;
function atmosphere(){
  if(ripple)ripple.offset.set(performance.now()/40000,performance.now()/60000);
  dome.position.copy(camera.position);
  if(!fall)return;const a=fall.geometry.attributes.position,rain=sky.value==='Rain',time=performance.now()/1000;
  fallData.forEach(([x,y,z],i)=>{const h=((y-time*(rain?38:4))%60+60)%60-30;
    if(rain){a.setXYZ?.(i*2,x,h,z);a.setXYZ?.(i*2+1,x-.1,h+1.6,z)}else a.setXYZ?.(i,x+Math.sin(time+i),h,z)});
  a.needsUpdate=true;fall.position.copy(camera.position);
}
const flies=r=>r.liftoff&&r.apogee>=2;
const mesh=(g,color,parent,basic)=>{const m=new THREE.Mesh(g,new(basic?THREE.MeshBasicMaterial:THREE.MeshStandardMaterial)(basic?{color,side:THREE.DoubleSide}:{color,side:THREE.DoubleSide,roughness:.35,metalness:.25}));m.castShadow=!basic;parent.add(m);return m};
function setup(){
  if(renderer)return true;
  try{renderer=new THREE.WebGLRenderer({antialias:true})}catch{hud.textContent='3D needs WebGL and the Three.js library. Go online once, then reload.';return false}
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));box.prepend(renderer.domElement);
  scene=new THREE.Scene();scene.background=new THREE.Color(0x3f6f9f);
  camera=new THREE.PerspectiveCamera(45,1,1,20000);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
  soft=tex(64,64,c=>{const g=c.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.5,'#fff9');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,64,64)});
  scenery();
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
  const [, , , , , , , tint, groups]=WEATHER[sky.value];
  for(let g=0;g<groups;g++){const a=g*2.4,d=90+rnd(g)*420,y=45+rnd(g+40)*Math.max(150,r.apogee);
    for(let j=0;j<7;j++){const c=puff(clouds,tint,.55);c.position.set(Math.cos(a)*d+(j-3)*13,y+rnd(g*7+j)*14,Math.sin(a)*d+rnd(j+g)*20);const w=28+rnd(g+j*3)*34;c.scale.set(w,w*.6,1)}}
  smoke=[...Array(90)].map(()=>puff(clouds,0xe8e8e8,0));
  P=path(r);
  if(blowT<Infinity){P.rows=P.rows.filter(q=>q.t<=blowT);Object.assign(P,{time:blowT,hit:P.rows.at(-1).sp,crash:true,fuel:true,stuck:false,blown:true})}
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
  // boosters: remember their meshes, and make a copy that falls away
  drops.forEach(d=>drop(d.copy));
  drops=s.filter(q=>q.p.type==='booster').reverse().map((q,i,a)=>{
    const end=i?a[i-1].x:1e9,own=body.children.filter(m=>{const x=L-m.position.y;return x>=q.x-1e-6&&x<end-1e-6});
    const copy=new THREE.Group(),inner2=new THREE.Group();inner2.scale.setScalar(k);inner2.position.y=-2;copy.add(inner2);
    own.forEach(m=>{const c=m.clone();c.geometry=m.geometry.clone();c.material=m.material.clone();inner2.add(c)});scene.add(copy);
    return{own,copy,at:r.seps[i],tail:-2+(L-q.x)*k}});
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
  buildTower();
  const water=land.value==='Ocean';
  const hues=P.fuel&&P.crash?[0xffffcc,0xffaa22,0xff4411,0x555555]:water?[0xffffff,0xcfe8ff,0x9fd0f0,0xffffff]:[0xc9ad84,0x9b7b53,0x6f5438,0x8d8880];
  boom=[...Array(70)].map((_,i)=>puff(clouds,hues[i?1+i%3:0],1,P.fuel&&P.crash&&i%3!==2));
  crater=new THREE.Group();clouds.add(crater);crater.visible=false;
  if(water)mesh(new THREE.TorusGeometry(3,.12,6,48),0xffffff,crater,true).rotation.x=Math.PI/2;
  if(!water){const end1=P.rows.at(-1),R=P.crash?Math.min(9,2+P.hit/15):1.1,y=Math.hypot(end1.x,end1.z)<4.4?.45:.08;crater.position.set(end1.x,y,end1.z);
    const burnt=P.fuel&&P.crash,n1=(a,k)=>Math.sin(a*5+k)*.5+Math.sin(a*11+k*2)*.3+Math.sin(a*23+k*3)*.2; // ragged edges
    const geo=new THREE.RingGeometry(.01,R*2,72,28),pos=geo.attributes.position,col=[];
    for(let i=0;i<pos.count;i++){
      const px=pos.getX(i),py=pos.getY(i),a=Math.atan2(py,px),r=Math.hypot(px,py),q=r/(R*(1+.14*n1(a,1))),grain=rnd(i);
      const h=q<1?.03+R*.34*Math.pow(q,4):R*.34*Math.exp(-Math.pow((q-1)/.3,2));
      pos.setXYZ(i,px,py,Math.max(.02,h*(1+.25*n1(a,3))+(grain-.5)*R*.06));
      const ray=n1(a*2,7)>.25&&q>1.1&&q<1.9; // streaks of thrown soil
      const c=q<.55?(burnt?[.05,.035,.03]:[.16,.10,.06]):q<.9?[.25,.16,.09]:q<1.2?[.46,.32,.19]:ray?[.42,.3,.18]:q<1.65?[.3,.28,.14]:[.27,.36,.16];
      const v=.82+grain*.36;col.push(c[0]*v,c[1]*v,c[2]*v)}
    geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.computeVertexNormals();
    const bowl=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true,side:THREE.DoubleSide}));bowl.rotation.x=-Math.PI/2;bowl.receiveShadow=bowl.castShadow=true;crater.add(bowl);
    for(let i=0;i<60;i++){const a=i*2.4+rnd(i),d=R*(.9+Math.pow(rnd(i+1),2)*1.8),k=R*(.025+Math.pow(rnd(i+7),3)*.14);
      const m=mesh(new THREE.DodecahedronGeometry(k),[0x5a452f,0x3f3022,0x7a6248][i%3],crater);m.position.set(Math.cos(a)*d,k*.4+(d<R*1.3?R*.2:0),Math.sin(a)*d);m.rotation.set(i,i*2,i*3);m.scale.y=.6}
    crater.userData.smoke=P.crash?[...Array(16)].map(()=>puff(crater,burnt?0x333333:0xa89278,0)):[]}
  drop(arrow);const b=dir*Math.PI/180;arrow=new THREE.Group();scene.add(arrow);
  if(wind>0){arrow.add(new THREE.ArrowHelper(new THREE.Vector3(-Math.sin(b),0,Math.cos(b)),new THREE.Vector3(-8,1,8),8,0x00e5ff,3,2));
    const w=label('Wind');w.position.set(-8,3,8);arrow.add(w)}
  const north=label('N');north.position.set(0,3,-30);arrow.add(north);
  marks=new THREE.Group();scene.add(marks); // a ring every tenth of apogee shows speed
  for(let i=10;i<=10;i++){const m=mesh(new THREE.TorusGeometry(6,.08,6,48),i===10?0xffb547:0xbcd4ea,marks,true);m.rotation.x=Math.PI/2;m.position.y=r.apogee*i/10}
}
function paint(){
  if(!renderer||!rocket)return;
  const [r,un]=lastSim,x=at(t),done=t>=P.time,e=t-P.time,h=x.h;
  const open=r.rec>0&&t>=openT(r)&&t<cutT&&t<relit(r)&&!done;
  cut.disabled=!open;
  rocket.visible=!(done&&P.crash);rocket.position.set(x.x,h+2,x.z);
  if(open)rocket.rotation.set(0,0,.12*Math.sin(t*2.2));else rocket.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...x.u));
  const wet=done&&land.value==='Ocean';
  crater.visible=done&&!P.blown&&(P.crash||P.stuck||wet);
  (crater.userData.smoke||[]).forEach((m,i)=>{const age=(performance.now()/1400+i/16)%1,R=Math.min(9,2+P.hit/15); // rising smoke or dust
    m.position.set(Math.sin(i*7)*R*.3+age*age*3,age*R*1.8,Math.cos(i*5)*R*.3);m.scale.setScalar(R*(.35+age*.9));m.material.opacity=.55*(1-age)});
  if(wet){const q=P.rows.at(-1);crater.position.set(q.x,.1,q.z);crater.scale.setScalar(1+(e%2.5))}
  if(done&&P.stuck){ // nose first, partly buried
    const n=new THREE.Vector3(x.u[0]*.3,-1,x.u[2]*.3).normalize();rocket.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),n);rocket.position.set(x.x,.7,x.z)}
  chute.scale.set(1,1,1);
  const k=Math.min(1,t/.4); // arms swing clear and the cable drops
  tower.userData.arms.forEach(g=>g.rotation.y=k*1.9);tower.userData.cable.rotation.z=-k*1.2;
  if(wet&&!P.crash){ // lie on the water and bob; a deployed canopy spreads out beside it
    const n=new THREE.Vector3(1,.15+.08*Math.sin(t*2.3),.2*Math.sin(t*.7)).normalize();
    rocket.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),n);rocket.position.set(x.x,.3+.18*Math.sin(t*2),x.z);
    if(r.rec>0&&P.time>=openT(r)&&P.time<cutT){chute.visible=true;chute.scale.set(1,.08,1);chute.rotation.set(0,0,0);chute.position.set(x.x-4,-.1+.1*Math.sin(t*2+1),x.z+1)}}
  // fins deflect with the stick straight away (drawn larger than real so you can see it)
  let cur=[0,0,0];for(const c of cmds){if(c[0]>t)break;cur=c}
  const stickOn=fins.value==='manual'&&(cur[1]||cur[2]);
  const local=stickOn?new THREE.Vector3().crossVectors(new THREE.Vector3(...x.u),new THREE.Vector3(cur[1],0,cur[2])):new THREE.Vector3(...x.ctl);
  local.applyQuaternion(rocket.quaternion.clone().invert()).normalize();
  const amp=stickOn?.45*Math.min(1,Math.hypot(cur[1],cur[2])):x.defl*Math.PI/60;
  finMeshes.forEach(m=>{const a=m.rotation.y,d=local.x*Math.cos(a)-local.z*Math.sin(a);m.rotation.x=(d||0)*amp});
  drops.forEach(d=>{const gone=t>d.at;d.own.forEach(m=>m.visible=!gone);d.copy.visible=gone;if(!gone)return;
    const q=at(d.at),age=t-d.at;d.copy.position.set(q.x+age*1.5,Math.max(.3,q.h+2+q.v*age-4.9*age*age),q.z);d.copy.rotation.z=age*2});
  flame.visible=x.F>0;flame.scale.y=.7+Math.min(1,x.F/20)+.2*Math.sin(t*60);const nozzle=tailAt(t);flame.position.y=nozzle-.8*flame.scale.y;
  inner.visible=glow.visible=flame.visible;inner.scale.y=flame.scale.y;inner.position.y=nozzle-.5*flame.scale.y;
  glow.position.y=nozzle-.4;glow.scale.setScalar(1.6+.4*Math.sin(t*47));
  if(t>cutT){const c=at(cutT),age=t-cutT,b=dir*Math.PI/180;
    chute.visible=true;chute.position.set(c.x-wind*Math.sin(b)*age,Math.max(-2,c.h+2-3*age),c.z+wind*Math.cos(b)*age);chute.rotation.z=.5*Math.sin(age*3)}
  else{chute.visible=open;chute.position.set(x.x,h+2,x.z);chute.rotation.z=.07*Math.sin(t*2.2)}
  smoke.forEach((s,i)=>{const born=i/smoke.length*r.burn,age=t-born;s.visible=age>0&&age<8&&at(born).F>0;if(!s.visible)return;
    const q=at(born);s.position.set(q.x+Math.sin(i*7)*age*.4,Math.max(.5,q.h+1+tailAt(born)),q.z+Math.cos(i*5)*age*.4);s.scale.setScalar(1.5+age*1.6);s.material.opacity=.65*(1-age/8)});
  boom.forEach((s,i)=>{s.visible=done&&(P.crash||land.value==='Ocean')&&e<(P.crash?3:1.5);if(!s.visible)return;
    const a=i*2.4,sp=3+i%9*1.5,up=4+i*7%13;
    s.position.set(x.x+Math.cos(a)*sp*e,Math.max(.3,h+1+up*e-6*e*e),x.z+Math.sin(a)*sp*e);
    s.scale.setScalar((P.crash?1:.4)*(i?1+i%4:14)*(.6+e*(i?1.2:2)));s.material.opacity=Math.max(0,1-e/(i?3:.6))});
  fuel(r,(r.rows[Math.floor(t/.005)]||r.rows.at(-1)).ps,Math.min(staging.manual?staging.sep.filter(x=>x<=t).length:r.seps.filter(x=>x<=t).length,r.burns.length-1));
  trail.geometry.setDrawRange(0,Math.min(401,Math.floor(t/P.time*400)+1));
  camera.position.set(Math.sin(phi)*Math.sin(theta),Math.cos(phi),Math.sin(phi)*Math.cos(theta)).multiplyScalar(done&&P.crash?Math.max(dist,35):dist).add(new THREE.Vector3(x.x,h+2,x.z));
  camera.position.y=Math.max(.5,camera.position.y);camera.lookAt(x.x,h+3,x.z);
  atmosphere();renderer.render(scene,camera);
  airflow(x);stageButtons();sound(x,open,done);
  const phase=done?(P.motorHit?'EXPLODED: hit the ground with the motor running':P.blown?'EXPLODED: detached while the motor was burning':wet&&!P.crash?'Splashdown, floating':P.crash?(P.fuel?'EXPLODED in flames':'SMASHED, no fuel left'):P.stuck?'Stuck in the dirt':'Landed')+` at ${(P.hit*un.v[0]).toFixed(1)} ${un.v[1]}`:x.F>0?'Boost':x.v>0?'Coast':open?'Descent with recovery':t>cutT?'Parachute cut':'Falling';
  const extra=`\nWind here ${(x.w*un.v[0]).toFixed(1)} ${un.v[1]}   Mach ${x.ma.toFixed(2)}`;
  hud.textContent=extra.slice(1)+`\n${phase}   t ${Math.min(t,P.time).toFixed(1)} s\nAltitude ${(h*un.d[0]).toFixed(0)} ${un.d[1]}   speed ${(x.sp*un.v[0]).toFixed(1)} ${un.v[1]}\nX (east) ${(x.x*un.d[0]).toFixed(0)}, north ${(-x.z*un.d[0]).toFixed(0)} ${un.d[1]}`+(fins.value!=='fixed'?`\nFin deflection ${x.defl.toFixed(1)}°`:'')+(r.cp==null||(r.cp-r.cg0)/r.D<1?'\nUnstable design: a real flight would not be straight.':'');
}
// Sounds are synthesised, so no audio files are needed
let ac,noise,roar,hiss,heard={};
const snd=document.createElement('input');snd.type='checkbox';snd.checked=true;snd.style.cssText='display:inline;width:24px;min-height:24px;vertical-align:middle';
const sndLabel=document.createElement('label');sndLabel.append(snd,' Sound effects');box.after(sndLabel);
function chain(type,freq,gain){const src=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();src.buffer=noise;f.type=type;f.frequency.value=freq;g.gain.value=gain;src.connect(f).connect(g).connect(ac.destination);return{src,f,g}}
function startAudio(){
  try{
    if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
      roar=chain('lowpass',500,0);hiss=chain('bandpass',700,0);for(const n of[roar,hiss]){n.src.loop=true;n.src.start()}}
    ac.resume();
  }catch{ac=null}
}
function burst(type,freq,len,vol,to=freq){const n=chain(type,freq,vol),now=ac.currentTime;n.f.frequency.exponentialRampToValueAtTime(to,now+len);n.g.gain.setValueAtTime(vol,now);n.g.gain.exponentialRampToValueAtTime(.001,now+len);n.src.start();n.src.stop(now+len)}
function tone(freq,len,vol){const o=ac.createOscillator(),g=ac.createGain(),now=ac.currentTime;o.frequency.setValueAtTime(freq,now);o.frequency.exponentialRampToValueAtTime(freq/3,now+len);g.gain.setValueAtTime(vol,now);g.gain.exponentialRampToValueAtTime(.001,now+len);o.connect(g).connect(ac.destination);o.start();o.stop(now+len)}
function quiet(){if(ac){roar.g.gain.value=0;hiss.g.gain.value=0}}
function sound(x,open,done){
  if(!ac||!id||!snd.checked){quiet();return}
  if(t<heard.t)heard={};
  const cutNow=t>cutT;
  roar.g.gain.value=x.F>0?Math.min(.9,.3+x.F/40):0;roar.f.frequency.value=350+x.F*18+Math.random()*120;
  hiss.g.gain.value=done?0:Math.min(.2,x.sp/250)+(sky.value==='Rain'?.12:0);
  if(!heard.go){tone(200,.15,.5);burst('highpass',1800,.1,.4);burst('lowpass',900,.6,.7,200)} // arms release, ignition
  if(open&&!heard.open){burst('highpass',1200,.2,.6);tone(140,.25,.5)}
  if(cutNow&&!heard.cut)tone(1200,.08,.4);
  if(done&&!heard.done){
    if(P.crash){burst('lowpass',1200,2.2,1,50);tone(90,1.2,.8);if(P.fuel)burst('bandpass',1600,1.8,.5,400)}
    else if(land.value==='Ocean')burst('bandpass',3000,1.1,.9,300);
    else{tone(P.stuck?100:150,.25,.6);burst('lowpass',500,.25,.5,100)}
  }
  if(x.F>0&&heard.go&&!heard.f)burst('lowpass',900,.6,.7,200); // next stage lights
  if(staging.sep.length>(heard.n||0))tone(220,.15,.6);
  heard={f:x.F>0,n:staging.sep.length,t,go:true,open:open||heard.open,cut:cutNow,done};
}
snd.onchange=quiet;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&id){stop();btn.textContent='Resume'}});
function stop(){quiet();cancelAnimationFrame(id);id=0;btn.textContent='Launch'}
function frame(now){
  if(location.hash!=='#sim'){stop();return}
  t=Math.min(end(),t+Math.max(0,Math.min(.1,(now-last)/1000))*$('speed').value);last=now;paint();
  if(t<end())id=requestAnimationFrame(frame);else stop();
}
btn.onclick=()=>{
  if(id){stop();btn.textContent='Resume';return}
  if(t>=end()){t=0;if(cutT<Infinity||cmds.length||staging.sep.length){restage();cutT=Infinity,cmds=[];build(lastSim[0])}}
  startAudio();
  box.scrollIntoView({block:'center'});
  btn.textContent='Pause';last=performance.now();id=requestAnimationFrame(frame);
};
$('restart').onclick=()=>{stop();t=0;restage();cutT=Infinity,cmds=[];build(lastSim[0]);paint()};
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
const mode=document.createElement('select'),modeLabel=document.createElement('label'),det=document.createElement('button'),ign=document.createElement('button');
mode.append(new Option('Automatic staging','auto'),new Option('Manual staging (buttons)','manual'));modeLabel.append('Staging',mode);box.before(modeLabel);
det.textContent='Detach booster';ign.textContent='Fire next stage';det.className=ign.className='primary';
const row=document.createElement('p');row.append(det,' ',ign);box.after(row);
function restage(){blowT=Infinity;staging.sep=[];staging.fire=[];lastSim=[simulate(lastSim[0].o),lastSim[1]]}
const resim=()=>{lastSim=[simulate(lastSim[0].o),lastSim[1]];build(lastSim[0])};
const landed=()=>t>=P.time&&!P.crash&&P.hit<=SAFE;
det.onclick=()=>{
  const r=lastSim[0],n=staging.sep.length,lit=n?staging.fire[n-1]:0,when=landed()?P.time:t;
  staging.sep.push(when);if(lit===undefined)staging.fire.push(Infinity); // dropped unfired: it can never light
  else if(when<lit+r.burns[n])blowT=when; // only a burning motor explodes
  resim();paint();
};
ign.onclick=()=>{
  if(landed()){t=Math.max(t,P.time+.05);staging.fire.push(t)}else staging.fire.push(t);
  resim();paint();
  if(!id){btn.textContent='Pause';last=performance.now();id=requestAnimationFrame(frame)}
};
mode.onchange=()=>{staging.manual=mode.value==='manual';if(staging.manual)$('speed').value='0.25';if(rocket){stop();t=0;cutT=Infinity;cmds=[];restage();build(lastSim[0]);paint()}};
function stageButtons(){
  const r=lastSim[0],many=r.burns.length>1,i=staging.sep.length,lit=i?staging.fire[i-1]:0;
  // allowed in flight before the canopy opens, after it is cut, or after a safe landing
  const ok=blowT===Infinity&&!(t>=P.time&&!landed())&&(landed()||(id&&(t<r.openAt||t>cutT||t>=relit(r))));
  modeLabel.hidden=!many;row.hidden=!many||!staging.manual;
  det.disabled=!(ok&&i<r.burns.length-1&&(lit===undefined||t>=lit)&&t>0);
  ign.disabled=!(ok&&i>staging.fire.length);
  for(const b of [det,ign])b.style.opacity=b.disabled?.35:1;
}
// One small fuel bar per stage, stacked like the rocket: top stage above, stage 1 at the bottom
function fuel(r,levels,gone){
  const n=levels.length;
  if(gauge.childElementCount!==n||gauge.dataset.n!=n){gauge.dataset.n=n;gauge.replaceChildren(...levels.map(()=>{
    const d=document.createElement('div'),txt=document.createElement('div'),bar=document.createElement('div'),fill=document.createElement('div');
    d.style.cssText='font-size:12px;line-height:1.3;margin-top:3px';bar.style.cssText='height:7px;background:#0008;border:1px solid #fff;border-radius:4px;overflow:hidden';fill.style.height='100%';
    bar.append(fill);d.append(txt,bar);return d}))}
  [...gauge.children].forEach((d,row)=>{
    const i=n-1-row,left=levels[i],name=n>1?`Stage ${i+1} fuel`:'Propellant left';
    d.firstChild.textContent=`${name} ${(left*100).toFixed(0)}%, ${show(r.props[i]*left,'mass')} ${unit('mass')}${i<gone?' (dropped)':''}`;
    d.style.opacity=i<gone?.5:1;const f=d.lastChild.firstChild;f.style.width=left*100+'%';f.style.background=left>.5?'#4cd964':left>.2?'#ffb547':'#ff5544'});
}
// Air settings
const rerun=()=>$('motor').dispatchEvent(new Event('input'));
const field=(title,el)=>{const l=document.createElement('label'),c=document.createElement('span');c.textContent=title;l.append(c,el);box.before(l);return c};
const gusts=document.createElement('select');gusts.append(new Option('Steady','0'),new Option('Light gusts','0.2'),new Option('Strong gusts','0.45'));
const site=document.createElement('input'),temp=document.createElement('input');site.type=temp.type='number';site.value=0;temp.value=15;
field('Gusts',gusts);const siteCap=field('',site),tempCap=field('',temp);
const tick=(text,on)=>{const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=on;c.style.cssText=snd.style.cssText;l.append(c,' '+text);box.before(l);return c};
const shear=tick('Wind gets stronger with height',true),streaks=tick('Show airflow',true);
function airLabels(u){
  siteCap.textContent=`Launch site height above sea level (${u.d[1]})`;site.value=Math.round(air.site*u.d[0]);
  tempCap.textContent=`Ground temperature (${imperial?'°F':'°C'})`;temp.value=Math.round(imperial?air.temp*9/5+32:air.temp);
}
gusts.onchange=()=>{air.gust=+gusts.value;rerun()};shear.onchange=()=>{air.shear=shear.checked;rerun()};streaks.onchange=()=>paint();
site.onchange=()=>{const v=site.value/lastSim[1].d[0];if(v>=0&&v<=4000){air.site=v;rerun()}else toast('Site height must be 0 to 4000 m (13123 ft)')};
temp.onchange=()=>{const v=imperial?(temp.value-32)*5/9:+temp.value;if(v>=-30&&v<=50){air.temp=v;rerun()}else toast('Temperature must be -30 to 50 °C (-22 to 122 °F)')};
let flow;
function airflow(x){ // streaks drifting with the local wind
  if(!flow){flow=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(900),3)),new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.45}));flow.frustumCulled=false;scene.add(flow)}
  flow.visible=streaks.checked&&x.w>.1;if(!flow.visible)return;
  const a=flow.geometry.attributes.position,time=performance.now()/1000,wrap=v=>((v%30)+30)%30-15,len=Math.min(2.5,x.w*.2);
  for(let i=0;i<150;i++){const px=x.x+wrap(rnd(i)*30+x.wx*time),py=x.h+2+wrap(rnd(i+1)*30),pz=x.z+wrap(rnd(i+2)*30+x.wz*time);
    a.setXYZ?.(i*2,px,py,pz);a.setXYZ?.(i*2+1,px+x.wx/x.w*len,py,pz+x.wz/x.w*len)}
  a.needsUpdate=true;
}
const base=graphs;
addEventListener('error',e=>toast('App error: '+e.message));
graphs=(r,u)=>{
  base(r,u);if(!r)return;stop();t=0;cutT=Infinity,cmds=[];cut.disabled=true;
  airLabels(u);wrap5.firstChild.textContent=`Rocket explodes if it hits faster than (${u.v[1]})`;inp5.value=+(limit*u.v[0]).toFixed(0);
  cap.textContent=`Wind speed for animation (${u.v[1]}), version 37`;inp.value=+(wind*u.v[0]).toFixed(1);$('fly').hidden=false;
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
inp.oninput=()=>{restage();const v=inp.value/lastSim[1].v[0];if(!(v>=0&&v<=15)){toast('Wind must be 0 to 15 m/s (49 ft/s)');return}wind=v;stop();t=0;cutT=Infinity,cmds=[];if(renderer&&flies(lastSim[0])){build(lastSim[0]);paint()}};
})();
