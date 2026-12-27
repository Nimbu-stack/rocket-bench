// FICTIONAL demo motors, not real products. curve: [seconds, newtons]; kg; m
const MOTORS={
 'DEMO-S (fictional)':{dia:.018,len:.07,total:.024,prop:.011,curve:[[0,0],[.1,12],[.3,7],[1.5,6],[1.7,0]]},
 'DEMO-L (fictional)':{dia:.029,len:.1,total:.09,prop:.032,curve:[[0,0],[.1,45],[.4,32],[1.6,28],[1.9,0]]}};
const impulse=(c,T=1e9)=>c.slice(1).reduce((s,[t,f],i)=>{const[t0,f0]=c[i];if(T<=t0)return s;const e=Math.min(T,t),fe=f0+(f-f0)*(e-t0)/(t-t0);return s+(f0+fe)/2*(e-t0)},0);
const thrust=(c,t)=>{const i=c.findIndex(p=>p[0]>t);return i<1?0:c[i-1][1]+(c[i][1]-c[i-1][1])*(t-c[i-1][0])/(c[i][0]-c[i-1][0])};

function finPoints(p){return p.shape==='triangular'?[[0,0],[p.sweep,p.span],[p.root,0]]:[[0,0],[p.sweep,p.span],[p.sweep+p.tip,p.span],[p.root,0]]}
function centroid(p,x0){
  if(p.type==='nose'){let a=0,m=0;for(let i=0;i<50;i++){const h=p.len/50,r0=radius(p,i*h),r1=radius(p,(i+1)*h),s=(r0+r1)*Math.hypot(h,r1-r0);a+=s;m+=s*(i+.5)*h}return x0+m/a}
  if(x0!=null)return x0+p.len/2;
  if(p.type==='fins'){if(p.shape==='elliptical')return p.pos+p.root/2;
    let a=0,c=0;finPoints(p).forEach(([x,y],i,q)=>{const[u,v]=q[(i+1)%q.length],k=x*v-u*y;a+=k;c+=(x+u)*k});return p.pos+c/(3*a)}
  return p.pos+(p.type==='streamer'?.025:p.len/2);
}
function stability(){
  const {s,L,D,m}=layout(),w=[];let mx=0;
  for(const p of project.parts)mx+=mass(p)*centroid(p,s.find(q=>q.p===p)?.x);
  const nose=s[0]?.p;let cn=0,cm=0;
  if(nose?.type!=='nose')w.push('CP needs a nose cone at the front.');
  else{cn=2;cm=2*nose.len*{conical:2/3,ogive:.466,elliptical:1/3}[nose.shape];
    const d=nose.dia,R=d/2;
    if(s.some(q=>Math.abs(q.p.dia-d)>1e-4))w.push('CP ignores diameter steps between sections.');
    for(const f of project.parts.filter(p=>p.type==='fins')){
      if(f.count!==3&&f.count!==4)w.push('CP is unreliable unless a fin set has 3 or 4 fins.');
      const cr=f.root,S=f.span,ell=f.shape==='elliptical',ct=ell?cr*(Math.PI/2-1):f.shape==='triangular'?0:f.tip,xs=ell?(cr-ct)/2:f.sweep;
      const mid=Math.hypot(S,xs+ct/2-cr/2);
      const n=(1+R/(S+R))*4*f.count*(S/d)**2/(1+Math.sqrt(1+(2*mid/(cr+ct))**2));
      cn+=n;cm+=n*(f.pos+xs*(cr+2*ct)/(3*(cr+ct))+(cr+ct-cr*ct/(cr+ct))/6)}
  }
  return{L,D,m,mx,cp:cn?cm/cn:null,cn,w};
}
// A stage is the airframe still attached while its motor burns; the aftmost booster fires first
function stages(o){
  const all=project.parts,{s}=layout(),b=s.filter(q=>q.p.type==='booster'),list=[];
  for(let c=b.length;c>=0;c--){
    const cut=c<b.length?b[c].x:1e9,keep=new Set(s.filter(q=>q.x<cut-1e-6).map(q=>q.p));
    project.parts=all.filter(p=>STACK.includes(p.type)?keep.has(p):p.pos<cut-1e-6);
    try{
      const st=stability(),q=c?b[c-1]:null,M=MOTORS[q?q.p.motor:o.motor]||MOTORS[o.motor],mount=project.parts.find(p=>p.type==='mount');
      list.push({...st,M,I:impulse(M.curve),burn:M.curve.at(-1)[0],xm:q?q.x+q.p.len-M.len/2:mount?mount.pos+mount.len/2:st.L-M.len/2,mount});
    }finally{project.parts=all}
  }
  let t0=0;for(const g of list){g.t0=t0;t0+=g.burn}
  return list;
}
// Air model. site: launch altitude (m), temp: ground temperature (°C)
const air={site:0,temp:15,gust:0,shear:true};
function airAt(h){
  const T=air.temp+273.15-.0065*Math.max(0,h),p=101325*Math.pow(Math.max(.1,1-.0065*(air.site+Math.max(0,h))/288.15),5.2559);
  return{rho:p/(287.05*T),a:Math.sqrt(1.4*287.05*T)};
}
// Rough drag rise near the speed of sound (a generic shape, not measured for this rocket)
const machCd=M=>M<.8?1:M<1.1?1+(M-.8)*2.6:Math.max(1.35,1.78-(M-1.1)*.5);
// speed is what a mast 10 m up would read; 1/7 power law above it
function windAt(speed,h,t){
  const k=air.shear?Math.pow(Math.min(600,Math.max(1,h))/10,1/7):1,g=air.gust;
  return{v:Math.max(0,speed*k*(1+g*(.6*Math.sin(1.3*t+.05*h)+.4*Math.sin(3.7*t+.11*h)))),turn:g*.6*Math.sin(.8*t+.03*h)};
}
const staging={manual:false,sep:[],fire:[]}; // button times in seconds
function simulate(o){
  const S=stages(o),first=S[0],top=S.at(-1),c=top.M.curve,w=[...first.w];
  const man=staging.manual,ig=S.map((g,i)=>i&&man?staging.fire[i-1]??Infinity:g.t0),sp=S.map((g,i)=>man?staging.sep[i-1]??Infinity:g.t0);
  const I=S.reduce((a,g)=>a+g.I,0),prop=S.reduce((a,g)=>a+g.M.prop,0);
  // CG and mass for stage j, with "left" kg of its propellant unburnt
  const load=(j,left)=>{const g=S[j];let m=g.m,mx=g.mx;S.slice(j).forEach((h,i)=>{const mm=h.M.total-h.M.prop+(i?h.M.prop:left);m+=mm;mx+=mm*h.xm});return{m,cg:mx/m}};
  const margin=(j,left)=>S[j].cp==null?null:(S[j].cp-load(j,left).cg)/S[j].D;
  if(!top.mount)w.push('No motor mount. The motor is assumed to sit at the tail.');
  else if(top.mount.dia-2*top.mount.thk<top.M.dia-1e-4)w.push('This motor is wider than the inside of the motor mount.');
  S.slice(1).forEach((g,i)=>{const x=margin(i+1,g.M.prop);w.push(`Stage ${i+2} ${man?'fires when you press the button':`ignites at ${g.t0.toFixed(1)} s after separation`}. Its margin: ${x==null?'n/a':x.toFixed(2)} calibres${x<1?' (UNSTABLE OR MARGINAL)':''}.`)});
  const rec=project.parts.reduce((a,p)=>a+(p.type==='chute'?o.chuteCd*Math.PI*p.dia**2/4:p.type==='streamer'?o.streamerCd*p.len*p.width:0),0);
  const body=o.cd*Math.PI*first.D**2/4,dt=.005,g=9.80665,rows=[];
  let j=0,t=0,h=0,v=0,apogee=0,tApo=0,vmax=0,amax=0,rail=null,vDep=null,liftoff=false,end=first.burn,openAt=Infinity;
  while(t<1000){
    while(j<S.length-1&&t>=sp[j+1])j++;
    const N=S[j],on=t>=ig[j],F=on?thrust(N.M.curve,t-ig[j]):0,left=N.M.prop*(on?1-impulse(N.M.curve,t-ig[j])/N.I:1),m=load(j,left).m,A=airAt(h),rho=A.rho;
    if(on)end=Math.max(end,ig[j]+N.burn);
    if(t>=end+o.delay)openAt=Math.min(openAt,t);
    const open=t>=openAt;if(open&&vDep===null)vDep=Math.abs(v);
    const k=.5*rho*(body*machCd(Math.abs(v)/A.a)+(open?rec:0));
    if(!liftoff&&F>m*g)liftoff=true;
    if(!liftoff&&t>first.burn)break;
    let nv=liftoff?(v+(F/m-g)*dt)/(1+k*Math.abs(v)*dt/m):0;
    const a=(nv-v)/dt,p=(left+S.slice(j+1).reduce((s,n)=>s+n.M.prop,0))/prop;
    rows.push({t,F,m,h,v,a,p,ps:S.map((n,i)=>i<j?(ig[i]===Infinity?1:0):i===j?left/n.M.prop:1)});
    v=nv;h+=v*dt;t+=dt;
    if(h>apogee){apogee=h;tApo=t}
    vmax=Math.max(vmax,v);if(t<=end+.1)amax=Math.max(amax,a);
    if(rail===null&&h>=o.rail)rail=v;
    if(liftoff&&h<=0&&t>.2){if(!ig.some((x,i)=>i&&x<Infinity&&x+S[i].burn>t))break;h=0;v=Math.max(0,v)}
  }
  return{...first,w,liftoff,apogee,tApo,vmax,amax,rail,vDep,time:t,land:Math.abs(v),rec,rows,I,prop,burn:end,openAt,o,props:S.map(g=>g.M.prop),burns:S.map(g=>g.burn),seps:sp.slice(1),
    cg0:load(0,first.M.prop).cg,cg1:load(S.length-1,0).cg,cp:first.cp,m0:load(0,first.M.prop).m,avg:I/end};
}
