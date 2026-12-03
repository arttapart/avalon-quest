// Quick live check: anonymous sign-in, create a room, read own view row through the public API.
const fs=require('fs');const cfg=fs.readFileSync(__dirname+'/../config.js','utf8');
const URL=cfg.match(/url:'([^']+)'/)[1],KEY=cfg.match(/anon:'([^']+)'/)[1];
(async()=>{
  const h={apikey:KEY,'content-type':'application/json'};
  const su=await fetch(URL+'/auth/v1/signup',{method:'POST',headers:h,body:'{}'});const sj=await su.json();
  console.log('anonymous sign-in:',su.status,sj.access_token?'ok':JSON.stringify(sj).slice(0,300));
  if(!sj.access_token)process.exit(1);
  const auth={...h,authorization:'Bearer '+sj.access_token};
  const r=await fetch(URL+'/functions/v1/game',{method:'POST',headers:auth,body:JSON.stringify({op:'create',name:'smoke'})});const t=await r.text();
  console.log('create room:',r.status,t.slice(0,300));
  let code;try{code=JSON.parse(t).view.code}catch(e){process.exit(1)}
  const v=await fetch(URL+'/rest/v1/views?select=code,ver&code=eq.'+code,{headers:auth});console.log('own view row:',v.status,(await v.text()).slice(0,200));
  // presence: a second phone joins, then goes silent; the host keeps pinging; the silent phone must be dropped from the lobby
  const s2=await (await fetch(URL+'/auth/v1/signup',{method:'POST',headers:h,body:'{}'})).json();const auth2={...h,authorization:'Bearer '+s2.access_token};
  const call=(a,b)=>fetch(URL+'/functions/v1/game',{method:'POST',headers:a,body:JSON.stringify({code,...b})}).then(r=>r.json());
  const j=await call(auth2,{op:'join',name:'silent'});console.log('join:',j.ok,j.view&&j.view.G.lobby);
  let lobby=j.view.G.lobby;const t0=Date.now();
  while(lobby.length>1&&Date.now()-t0<40000){await new Promise(z=>setTimeout(z,4000));await call(auth,{op:'ping'});lobby=(await call(auth,{op:'sync'})).view.G.lobby;}
  console.log('silent phone dropped after',Math.round((Date.now()-t0)/1000),'s; lobby',lobby);if(lobby.length!==1)process.exit(1);
  const back=await call(auth2,{op:'ping'});console.log('dropped phone ping:',JSON.stringify(back));if(back.err!=='notMember')process.exit(1);
  const l=await call(auth,{op:'leave'});console.log('leave:',JSON.stringify(l));
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
