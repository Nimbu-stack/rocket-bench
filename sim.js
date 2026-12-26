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
function simulate(o){
  const M=MOTORS[o.motor],st=stability(),c=M.curve,I=impulse(c),burn=c.at(-1)[0];
  const mount=project.parts.find(p=>p.type==='mount'),xm=mount?mount.pos+mount.len/2:st.L-M.len/2;
  const cg=(prop)=>(st.mx+(M.total-M.prop+prop)*xm)/(st.m+M.total-M.prop+prop);
  if(!mount)st.w.push('No motor mount. The motor is assumed to sit at the tail.');
  else if(mount.dia-2*mount.thk<M.dia-1e-4)st.w.push('This motor is wider than the inside of the motor mount.');
  const rec=project.parts.reduce((a,p)=>a+(p.type==='chute'?o.chuteCd*Math.PI*p.dia**2/4:p.type==='streamer'?o.streamerCd*p.len*p.width:0),0);
  const body=o.cd*Math.PI*st.D**2/4,dt=.005,g=9.80665,rows=[];
  let t=0,h=0,v=0,apogee=0,tApo=0,vmax=0,amax=0,rail=null,vDep=null,liftoff=false;
  while(t<1000){
    const F=thrust(c,t),used=M.prop*impulse(c,t)/I,m=st.m+M.total-used,rho=1.225*Math.pow(Math.max(.1,1-.0065*h/288.15),4.256);
    const open=t>=burn+o.delay;if(open&&vDep===null)vDep=Math.abs(v);
    const k=.5*rho*(body+(open?rec:0));
    if(!liftoff&&F>m*g)liftoff=true;
    if(!liftoff&&t>burn)break;
    let nv=liftoff?(v+(F/m-g)*dt)/(1+k*Math.abs(v)*dt/m):0;
    const a=(nv-v)/dt;
    rows.push({t,F,m,h,v,a});
    v=nv;h+=v*dt;t+=dt;
    if(h>apogee){apogee=h;tApo=t}
    vmax=Math.max(vmax,v);if(t<=burn+.1)amax=Math.max(amax,a);
    if(rail===null&&h>=o.rail)rail=v;
    if(liftoff&&h<=0&&t>.2)break;
  }
  return{...st,liftoff,apogee,tApo,vmax,amax,rail,vDep,time:t,land:Math.abs(v),rec,rows,I,burn,cg0:cg(M.prop),cg1:cg(0),m0:st.m+M.total,avg:I/burn};
}
