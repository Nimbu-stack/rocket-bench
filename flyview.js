(()=>{
const cv=$('sky'),c=cv.getContext('2d'),btn=$('play');
let t=0,last=0,id=0;
function paint(){
  const [r,u]=lastSim,W=cv.clientWidth,H=360,q=devicePixelRatio||1;
  if(!W)return;
  cv.width=W*q;cv.height=H*q;c.scale(q,q);c.font='13px Barlow,sans-serif';
  if(!flies(r)){c.fillStyle='#ffb547';
    ['This design cannot fly on this motor.',`Liftoff mass: ${show(r.m0,'mass')} ${unit('mass')}.`,'Choose a stronger motor, or reduce mass','in the Design tab.'].forEach((s,i)=>c.fillText(s,10,30+i*20));return}
  const x=r.rows[Math.min(r.rows.length-1,Math.floor(t/.005))],ground=H-20,top=70;
  const y=ground-Math.max(0,x.h)/r.apogee*(ground-top),mid=W/2;
  const open=r.rec>0&&t>=r.burn+Number($('delay').value),done=t>=r.time-.01;
  c.strokeStyle='#2d4a68';c.fillStyle='#93aac0';
  for(let i=0;i<=4;i++){const gy=ground-(ground-top)*i/4;c.beginPath();c.moveTo(0,gy);c.lineTo(W,gy);c.stroke();c.fillText(`${Math.round(r.apogee*i/4*u.d[0])} ${u.d[1]}`,6,gy-4)}
  c.fillStyle='#31543a';c.fillRect(0,ground,W,20);
  if(open&&!done){c.fillStyle='#f08ab0';c.beginPath();c.arc(mid,y-52,22,Math.PI,0);c.fill();c.strokeStyle='#e6eef5';c.beginPath();c.moveTo(mid-22,y-52);c.lineTo(mid,y-28);c.lineTo(mid+22,y-52);c.stroke()}
  c.save();c.translate(mid,y);
  if(!open&&x.v<0&&!done){c.translate(0,-16);c.rotate(Math.PI);c.translate(0,16)} // nose down without recovery
  if(x.F>0){c.fillStyle='#ffb547';c.beginPath();c.moveTo(-4,0);c.lineTo(0,12+x.F%7);c.lineTo(4,0);c.fill()}
  c.fillStyle='#e6eef5';c.beginPath();c.moveTo(0,-34);c.quadraticCurveTo(6,-28,5,-20);c.lineTo(5,0);c.lineTo(-5,0);c.lineTo(-5,-20);c.quadraticCurveTo(-6,-28,0,-34);c.fill();
  c.fillStyle='#f2c14e';for(const s of[-1,1]){c.beginPath();c.moveTo(5*s,-10);c.lineTo(12*s,0);c.lineTo(5*s,0);c.fill()}
  c.restore();
  const phase=done?'Landed':x.F>0?'Boost':x.v>0?'Coast':open?'Descent with recovery':'Falling';
  c.fillStyle='#e6eef5';c.fillText(`${phase}   t ${t.toFixed(1)} s`,8,18);
  c.fillText(`Altitude ${(Math.max(0,x.h)*u.d[0]).toFixed(0)} ${u.d[1]}   speed ${(Math.abs(x.v)*u.v[0]).toFixed(1)} ${u.v[1]}`,8,36);
  if(r.cp==null||(r.cp-r.cg0)/r.D<1){c.fillStyle='#ffb547';c.fillText('Unstable design: a real flight would not be straight.',8,54)}
}
function stop(){cancelAnimationFrame(id);id=0;btn.textContent='Launch'}
function frame(now){
  if(location.hash!=='#sim'){stop();return}
  const r=lastSim[0];
  t=Math.min(r.time,t+Math.max(0,Math.min(.1,(now-last)/1000))*+$('speed').value);last=now;paint();
  if(t<r.time)id=requestAnimationFrame(frame);else stop();
}
btn.onclick=()=>{
  if(id){stop();btn.textContent='Resume';return}
  if(t>=lastSim[0].time)t=0;
  cv.scrollIntoView({block:'center'});
  btn.textContent='Pause';last=performance.now();id=requestAnimationFrame(frame);
};
$('restart').onclick=()=>{stop();t=0;paint()};
const flies=r=>r.liftoff&&r.apogee>=2;
const base=graphs;
addEventListener('error',e=>toast('App error: '+e.message));
graphs=(r,u)=>{base(r,u);if(!r)return;stop();t=0;$('fly').hidden=false;btn.disabled=$('restart').disabled=!flies(r);paint()};
})();
