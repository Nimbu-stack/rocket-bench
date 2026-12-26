(()=>{
const box=$('stage'),info=$('pick');
const COLOR={nose:0xe06c55,body:0xdfe7ee,payload:0x6fb3d9,coupler:0x9b8cd9,fins:0xf2c14e,mount:0x7fbf7f,chute:0xf08ab0,streamer:0xf08ab0,lug:0xaaaaaa};
let renderer,scene,camera,model,theta=.6,phi=1.4,dist=1,target;
const setup=()=>{
  if(renderer)return true;
  try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true})}catch{info.textContent='3D needs WebGL and the Three.js library. Go online once, then reload.';return false}
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));box.append(renderer.domElement);
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(35,1,.001,200);target=new THREE.Vector3();
  const sun=new THREE.DirectionalLight(0xffffff,.6);sun.position.set(2,3,4);
  scene.add(new THREE.HemisphereLight(0xffffff,0x334455,.75),sun);
  controls(renderer.domElement);return true;
};
const view=()=>{
  camera.position.set(Math.sin(phi)*Math.sin(theta),Math.cos(phi),Math.sin(phi)*Math.cos(theta)).multiplyScalar(dist).add(target);
  camera.lookAt(target);renderer.render(scene,camera);
};
function build(refit){
  if(!setup())return;
  if(model){scene.remove(model);model.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})}
  model=new THREE.Group();scene.add(model);
  const {s,L,D}=layout(),ex=+$('explode').value,gap=L*.18*ex,clear=$('clear').checked;
  const top=L/2,host=x=>{const i=s.findIndex(q=>x>=q.x&&x<q.x+q.p.len);return i<0?Math.max(0,s.length-1):i};
  const rAt=x=>{const q=s[host(x)];return q?q.p.type==='nose'?radius(q.p,Math.max(0,Math.min(x-q.x,q.p.len))):q.p.dia/2:0};
  for(const p of project.parts){
    const on=p.id===sel,see=clear&&STACK.includes(p.type)&&!on;
    const mat=()=>new THREE.MeshStandardMaterial({color:COLOR[p.type],emissive:on?0x995500:0,side:THREE.DoubleSide,roughness:.6,transparent:see,opacity:see?.25:1,depthWrite:!see});
    const g=new THREE.Group();g.userData.id=p.id;model.add(g);
    const add=geo=>{const m=new THREE.Mesh(geo,mat());g.add(m);return m};
    const tube=(r,len,open)=>add(new THREE.CylinderGeometry(r,r,len,40,1,open));
    if(STACK.includes(p.type)){
      const i=s.findIndex(q=>q.p===p),x=s[i].x;
      if(p.type==='nose'){add(new THREE.LatheGeometry([...Array(31)].map((_,k)=>new THREE.Vector2(radius(p,p.len*k/30),-p.len*k/30)),40));g.position.y=top-x}
      else{tube(p.dia/2,p.len,true);g.position.y=top-x-p.len/2}
      g.position.y-=gap*i;
    }else if(p.type==='fins'){
      const r=rAt(p.pos+p.root/2);
      const pts=p.shape==='elliptical'?[...Array(25)].map((_,k)=>{const t=Math.PI*k/24;return[p.span*Math.sin(t),p.root/2*(1-Math.cos(t))]})
        :p.shape==='triangular'?[[0,0],[p.span,p.sweep],[0,p.root]]:[[0,0],[p.span,p.sweep],[p.span,p.sweep+p.tip],[0,p.root]];
      const shape=new THREE.Shape(pts.map(([h,a])=>new THREE.Vector2(h,-a)));
      for(let k=0;k<p.count;k++){
        const arm=new THREE.Group();arm.rotation.y=2*Math.PI*k/p.count;g.add(arm);
        const geo=new THREE.ExtrudeGeometry(shape,{depth:p.thk,bevelEnabled:false});geo.translate(0,0,-p.thk/2);
        const m=add(geo);arm.add(m);m.position.x=r+p.span*ex;
      }
      g.position.y=top-p.pos-gap*host(p.pos);
    }else{
      const soft=p.type==='chute'||p.type==='streamer',len=p.type==='streamer'?.05:p.len;
      const m=tube(soft?Math.max(.003,rAt(p.pos)*.75):p.dia/2,len,!soft);
      g.position.y=top-p.pos-len/2-gap*host(p.pos);
      if(p.type==='lug')m.position.z=rAt(p.pos)+p.dia/2+D*ex;
      else m.position.x=-(D*1.6)*ex;
    }
  }
  if(refit){const b=new THREE.Box3().setFromObject(model);if(!b.isEmpty()){b.getCenter(target);
    const v=b.getSize(new THREE.Vector3()),t=Math.tan(camera.fov*Math.PI/360);
    dist=Math.max(v.y/2/t,Math.max(v.x,v.z)/2/t/camera.aspect)*1.2+Math.max(v.x,v.z)/2}}
  view();
}
function refresh(refit){
  if(location.hash!=='#view3d'||!setup())return;
  renderer.setSize(box.clientWidth,box.clientHeight);camera.aspect=box.clientWidth/box.clientHeight;camera.updateProjectionMatrix();
  $('pick3').replaceChildren(new Option('Highlight a component',''),...project.parts.map(p=>new Option(NAMES[p.type],p.id)));
  $('pick3').value=project.parts.some(p=>p.id===sel)?sel:'';
  build(refit);
}
function controls(el){
  const pts=new Map();let moved=0,multi=false;
  const mid=()=>{const a=[...pts.values()];return{x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2,d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)}};
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);if(!pts.size){moved=0;multi=false}pts.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pts.size>1)multi=true};
  el.onpointermove=e=>{
    const o=pts.get(e.pointerId);if(!o)return;
    const before=pts.size===2&&mid(),dx=e.clientX-o.x,dy=e.clientY-o.y;
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY});moved+=Math.abs(dx)+Math.abs(dy);
    if(pts.size===1){theta-=dx*.01;phi=Math.max(.05,Math.min(3.09,phi-dy*.01))}
    else if(before){const a=mid(),k=2*dist*Math.tan(camera.fov*Math.PI/360)/el.clientHeight;
      if(a.d>0)dist=Math.max(.05,Math.min(50,dist*before.d/a.d));
      camera.updateMatrixWorld();
      target.addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0),-(a.x-before.x)*k)
        .addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1),(a.y-before.y)*k)}
    view();
  };
  el.onpointerup=e=>{
    pts.delete(e.pointerId);
    if(pts.size||multi||moved>8)return;
    const r=el.getBoundingClientRect(),ray=new THREE.Raycaster();
    ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},camera);
    const hits=ray.intersectObjects(model.children,true);
    let o=(hits.find(h=>!h.object.material.transparent)||hits[0])?.object;
    while(o&&!o.userData.id)o=o.parent;
    sel=o?.userData.id;refresh();
  };
  el.onpointercancel=e=>pts.delete(e.pointerId);
}
$('explode').oninput=()=>build(true);
$('clear').onchange=()=>build();
$('pick3').onchange=()=>{sel=+$('pick3').value||undefined;build()};
$('reset').onclick=()=>{theta=.6;phi=1.4;refresh(true)};
addEventListener('hashchange',()=>refresh(true));
addEventListener('resize',()=>refresh(true));
refresh(true);
})();
