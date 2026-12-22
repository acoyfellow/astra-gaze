// Smoke-test the actual served JS, not the independent src/domain bench.
// This checks numerical and UI invariants with synthetic features, NOT camera accuracy.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import worker from '../src/worker.js';
const request=(path,init)=>worker.fetch(new Request('https://test.invalid'+path,init));
const page=await request('/');
assert.equal(page.headers.get('permissions-policy'),'camera=(self)');
assert.equal((await (await request('/status.json')).json()).version,'0.7.0');
assert.match(await (await request('/llms.txt')).text(),/holdout|leave-one-location/i);
assert.equal((await (await request('/mcp',{method:'POST',body:JSON.stringify({method:'tools/list',id:1})})).json()).result.tools[0].name,'gaze_status');
const diagLow = await (await request('/api/diagnose',{method:'POST',body:JSON.stringify({calibration:{residuals:[1],spans:[4,0.8],noise:[0.3,0.4],rmseDeg:1.5}})})).json();
assert.equal(diagLow.verdict,'LOW_VERTICAL_SNR');
const diagOk = await (await request('/api/diagnose',{method:'POST',body:JSON.stringify({calibration:{residuals:[1],spans:[6,3.2],noise:[0.2,0.2],rmseDeg:1.2}})})).json();
assert.equal(diagOk.verdict,'GOOD_LOCK');
assert.match(await (await request('/bridge.py')).text(), /CGEventCreateMouseEvent/);
const js=(await page.text()).split('<script type="module">')[1].split('</script>')[0].replace(/^import .*;$/m,'');
const no=()=>{},classList={add:no,remove:no,toggle:no},g=new Proxy({},{get:()=>no});
function el(){return {style:{},checked:true,classList,remove:no,appendChild:no,getContext:()=>g,setAttribute:no,getBoundingClientRect:()=>({left:0,top:0,width:10,height:10})};}
const document={getElementById:el,body:el(),querySelectorAll:()=>[],createElement:el};
const c={document,assert,innerWidth:1440,innerHeight:900,outerHeight:980,window:{addEventListener:no,screenX:200,screenY:40},screen:{width:1440,height:900,availLeft:0,availTop:0},performance:{now:()=>c.time},time:0};
vm.runInNewContext(js+`
running=true;startCalibration();
// Fixed camera geometry: one-pixel iris motion has the same scale on both axes.
for (const H of [720,960]) {
  const lm=Array.from({length:478},()=>({x:.5,y:.5}));
  const put=(i,x,y)=>lm[i]={x:x/1280,y:.5+y/H};
  for(const [a,b,u,d,i,x] of [[33,133,159,145,468,580],[362,263,386,374,473,700]]){
    put(a,x-25,0);put(b,x+25,0);put(u,x,-6);put(d,x,6);put(i,x-1,1);
    put(i+1,x+8,0);put(i+3,x-8,0);put(i+2,x,-8);put(i+4,x,8);
  }
  const data=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,-60,1];
  const frame={faceLandmarks:[lm],facialTransformationMatrixes:[{data}]};
  const f=extract(frame,1280,H);
  assert.equal(reject(f),'');assert.ok(Math.abs(f.u-.02)<1e-6 && Math.abs(f.v-.02)<1e-6);
  assert.ok(Math.abs(f.irisY-16)<1e-6);assert.ok(Math.abs(f.irisX-16)<1e-6);
  data[8]=-.1;data[9]=-.15;const moved=extract(frame,1280,H);
  assert.ok(moved.yaw>0 && moved.pitch>0);
}
function synthetic(p,i=0) {
  const f={z:55+5*Math.sin(i),ex:Math.cos(i),ey:3*Math.sin(i),c:Math.cos(i/13),s:Math.sin(i/13),hx:.06*Math.sin(i),hy:.06*Math.cos(i),width:50,yaw:0,pitch:0,roll:0,du:0,dv:0};
  const [a,b]=local(f,...ray(f,p));
  f.u=(a-.55*f.hx)/2.4;f.v=(b-.55*f.hy)/2.4;
  return f;
}
assert.equal(reject({lBlink:.8,rBlink:0}),'blink');
for(let i=0;i<pts.length;i++) {
  const f=synthetic(cssPoint(pts[i]),i/3);
  collect(f,time+100,''); assert.equal(samples.length,0);
  collect(f,time+700,'blink');assert.equal(samples.length,0);
  for(let j=0;j<=6;j++){
    time=since+740+j*50;collect(j===1?{...f,u:f.u+.3}:f,time,'');
  }
  assert.equal(index,i+1);assert.equal(anchors[i].trimmed,1);
}
for(let j=0;stage==='sweep' && j<100;j++) {
  time=since+400+j*40;collect(synthetic(cssPoint(pts[0]),j/25),time,'');
}
assert.equal(stage,'idle');assert.equal(report.residuals.length,13);assert.ok(report.rmsePx<.01);assert.ok(Number.isFinite(report.condition));
const p=[400,370],v=predict(model,synthetic(p,5));assert.ok(Math.hypot(v[0]-400,v[1]-370)<.01);
const altered=anchors.map((r,i)=>i===2?{...r,target:[390,390]}:r);
const bad=validate(altered,sweep);assert.deepEqual(bad.residuals[2].predicted,report.residuals[2].predicted);assert.ok(bad.rmsePx>90);
assert.ok(validate(anchors.map(r=>({...r,f:{...r.f,v:0}})),sweep).weak);
// Verify window.screenX/screenY shifts camera origin ox/oy accurately
assert.equal(geometry.ox, 1440/2 - 200);
assert.ok(geometry.oy < -(40 + 80));
window.screenX = 500; syncWindowOrigin();
assert.equal(geometry.ox, 1440/2 - 500);
// Verify S1 Gatekeeper rejects blink and accepts grounded click
const fClean = { ...synthetic([500, 400], 1), lBlink: 0.05, rBlink: 0.05 };
const rBlink = s1GateAndAdapt([520, 410], [500, 400], { ...fClean, lBlink: 0.7 }, 'locked');
assert.equal(rBlink.accepted, false); assert.equal(rBlink.reason, 'blink');
// Perturb ray offset to simulate ~90px raw optical error, then hillclimb 6 confirmed intents and prove error shrinks!
model[0].b[0] += 0.05; model[1].b[0] -= 0.04;
const pBefore = predict(model, fClean);
const errBefore = Math.hypot(pBefore[0] - 500, pBefore[1] - 400);
assert.ok(errBefore > 50, 'expected perturbed error > 50px');
for (let step = 0; step < 6; step++) {
  const pred = predict(model, fClean);
  const res = s1GateAndAdapt([500, 400], pred, fClean, 'locked');
  assert.equal(res.accepted, true);
}
const pAfter = predict(model, fClean);
const errAfter = Math.hypot(pAfter[0] - 500, pAfter[1] - 400);
assert.ok(errAfter < errBefore * 0.45, 'expected hillclimb to cut error by >55%: ' + errBefore + ' -> ' + errAfter);
assert.equal(classifyDiagnostics(report, null).verdict, 'GOOD_LOCK');
`,c);
console.log('PASS served module, HTTP routes, blink, MAD trim, automatic calibration, ray round-trip, LOO isolation and weak signal');
