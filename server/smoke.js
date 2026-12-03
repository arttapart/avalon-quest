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
  const l=await fetch(URL+'/functions/v1/game',{method:'POST',headers:auth,body:JSON.stringify({op:'leave',code})});console.log('leave:',l.status,(await l.text()).slice(0,100));
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
