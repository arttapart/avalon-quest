// multi-phone online test: node mp.js <n> <outprefix> [url]
const {chromium,devices}=require('playwright');
const N=+process.argv[2]||5,OUT=process.argv[3]||'mp_',URL=process.argv[4]||'http://localhost:8790/';
const NAMES=['فرشاد','سارا','امید','مینا','کاوه','نگار','بهرام','شیرین','آرش','لیلا'];
const AUTO=`window.AUTO=setInterval(()=>{if(window._busy||!G||!G.players)return;const v=G.view,ph=G.phase,p=G.players[v];if(!p)return;
 const go=(a,d)=>{window._busy=1;act(a,d);setTimeout(()=>window._busy=0,600+Math.random()*500);};const ids=G.players.map(x=>x.id);
 if(ph==='lvote'&&G.lv[v]==null)go('lvote',{v:(v+1)%G.n});
 else if(ph==='crown'&&!G.nightOk[v])go('nightGo');
 else if(ph==='reveal'&&!p.ready)go('ready');
 else if(ph==='talk'&&speaker()===v)go('talkDone');
 else if(ph==='team'&&G.leader===v){const t=ids.slice().sort(()=>Math.random()-.5).slice(0,sizes()[G.qi]);go('qbSend',{team:t,mag:t[0]});}
 else if(ph==='quest'&&G.team.includes(v)&&G.plays[v]==null){const o=cardOptions(v);go('play',{c:o.f?'f':'s'});}
 else if(ph==='transition'&&G.leader===v){if(G.nextLeader==null)go('qbTransTap',{i:ids.filter(canLead)[0]});else{const c=ids.filter(x=>canAmu(x)&&x!==G.nextLeader);if(G.amuNow&&G.amuTo==null&&c.length)go('qbTransTap',{i:c[0]});else go('transOk');}}
 else if(ph==='amuPick'&&G.amuHolder===v)go('qbCheckOk',{t:ids.filter(canCheck)[0]});
 else if(ph==='amuCard'&&G.amuTarget===v)go('qbLoyOk',{c:cardChoices(v)[0]});
 else if(ph==='amuSee'&&G.amuHolder===v)go('seeOk');
 else if(ph==='newRound'&&G.leader===v)go('qbNewRound');
 else if(ph==='discuss'&&G.leader===v)go('discussOk');
 else if(ph==='huntDecide'&&!G.hd.tap[v])go('hdTap',{v:p.role==='hunter'?'y':'r'});
 else if(ph==='hunt'&&p.role==='hunter'){const pk=G.hunt.picks;if(pk.length<2){const t=ids.find(x=>x!==v&&!pk.some(y=>y.p===x));const needC=roleList().includes('cleric')&&!pk.some(y=>y.r==='cleric');go('huntAdd',{p:t,r:needC?'cleric':'servant'});}else go('qbHuntFire');}
 else if(ph==='lc'&&G.lc.picks[v]==null)go('lcOk',{sel:lcList(v).slice(0,lcNeed(v))});
 else if(ph==='lcShow'&&!(G.lcs.ok||{})[v]&&!G.lcs.steps[G.lcs.k].fin)go('lcGo');
},400);`;
(async()=>{const b=await chromium.launch();const P=[],errs=[];globalThis.ERRS=errs;
 for(let k=0;k<N;k++){const ctx=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1});const p=await ctx.newPage();await p.addInitScript({path:__dirname+'/audit.js'});p.on('pageerror',e=>errs.push(k+': '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push(k+' console: '+m.text())});p.on('response',r=>{if(/functions\/v1|auth\/v1/.test(r.url())&&r.status()>=400)errs.push(k+' http '+r.status()+' '+r.url());});await p.goto(URL);P.push(p);}
 await P[0].waitForTimeout(2200);
 // host creates
 const named=async(p,nm)=>{await p.waitForSelector('#iName',{timeout:15000});await p.fill('#iName',nm);await p.tap('.iGo');await p.waitForSelector('.ibt:not(.hold) .emb',{timeout:5000});await p.waitForTimeout(900);};
 await named(P[0],NAMES[0]);await P[0].tap('[data-act="create"]');
 await P[0].waitForFunction(()=>NET.code&&G.phase==='lobby',null,{timeout:20000});const code=await P[0].evaluate(()=>NET.code);console.log('room',code);
 await P[0].screenshot({path:OUT+'host_name.png'});
 for(let k=1;k<N;k++){const p=P[k];await named(p,NAMES[k]);await p.tap('[data-act="joinOpen"]');await p.waitForSelector('#vin',{timeout:15000});await p.type('#vin',code);}
 for(const p of P)await p.waitForFunction(n=>G.phase==='lobby'&&G.lobby.length===n&&document.querySelector('.lob'),N,{timeout:30000});
 await P[0].waitForTimeout(1500);await P[0].screenshot({path:OUT+'lobby_host.png'});await P[1].screenshot({path:OUT+'lobby_guest.png'});
 // host confirms roles and starts
 await P[0].evaluate(()=>{document.querySelector('[data-act="lsheet"][data-v="roles"]').click();});await P[0].waitForTimeout(1500);
 const OPT=(process.argv[5]||'').split(',').filter(Boolean);for(const r of OPT){await P[0].evaluate(r=>act('optTog',{v:r}),r);await P[0].waitForTimeout(500);}
 if(OPT.length)await P[0].screenshot({path:OUT+'roles.png'});
 await P[0].evaluate(()=>{document.querySelector('[data-act="rolesOk"]').click();});await P[0].waitForTimeout(1500);
 await P[1].waitForFunction(()=>G.rolesOk,null,{timeout:10000});
 await P[0].evaluate(()=>{document.querySelector('[data-act="start"]').click();});
 for(const p of P)await p.waitForFunction(()=>G.phase==='lvote',null,{timeout:15000});
 await P[0].waitForTimeout(2500);await P[2].screenshot({path:OUT+'lvote.png'});
 // vote via UI
 for(const p of P){await p.evaluate(()=>{const b=document.querySelector('[data-act="lvote"]');b&&b.click();});}
 for(const p of P)await p.waitForFunction(()=>G.phase==='crown',null,{timeout:15000});
 await P[1].waitForTimeout(4000);await P[1].screenshot({path:OUT+'crown.png'});
 // reload a guest mid-game to test rejoin
 await P[3%N].reload();await P[3%N].waitForFunction(()=>NET.ready&&G.phase&&G.phase!=='home',null,{timeout:20000});console.log('rejoin ok',await P[3%N].evaluate(()=>G.phase+' view '+G.view));
 for(const p of P)await p.evaluate(AUTO);
 const t0=Date.now();let shot=0;const seen=new Set();
 while(Date.now()-t0<600000){await P[0].waitForTimeout(1500);const ph=await Promise.all(P.map(p=>p.evaluate(()=>G.phase)));
   const key=ph[1]+(ph[1]==='lcShow'?await P[1].evaluate(()=>G.lcs.k):'');if(!seen.has(key)){seen.add(key);await P[1].screenshot({path:OUT+'ph_'+(shot++)+'_'+key+'.png'});}
   if(ph.every(x=>x==='end'))break;}
 const fin=await Promise.all(P.map(p=>p.evaluate(()=>G.phase+':'+G.winner+':'+G.players.filter(x=>x.role==='hidden').length)));console.log('final',fin.join(' '),((Date.now()-t0)/1000|0)+'s');
 await P[0].waitForTimeout(9000);await P[0].screenshot({path:OUT+'end.png'});
 // guests leave with the end-screen exit button (scores sheet) and land on the start screen
 for(const p of P.slice(1,Math.max(2,N-1))){await p.evaluate(()=>{const s=document.querySelector('.eSkip');if(s)s.click();});await p.waitForTimeout(600);
   await p.evaluate(()=>document.querySelector('[data-act="endScore"]').click());await p.waitForSelector('[data-act="gameExit"]',{timeout:8000});await p.tap('[data-act="gameExit"]');}
 try{for(const p of P.slice(1,Math.max(2,N-1)))await p.waitForSelector('#iName,.ibt:not(.hold) .emb',{timeout:20000});console.log('exit button: guests back at start');}catch(e){errs.push('exit button: guests did not return to start');}
 // host ends the game from the top-right token: every phone must return to the start screen
 await P[0].evaluate(()=>{const s=document.querySelector('.eSkip');if(s)s.click();});await P[0].waitForTimeout(800);
 await P[0].tap('.endG');await P[0].waitForSelector('[data-act="endGo"]',{timeout:5000});await P[0].tap('[data-act="endGo"]');
 try{for(const p of P)await p.waitForSelector('#iName,.ibt:not(.hold) .emb',{timeout:45000});console.log('end game: all phones back at start');}catch(e){const st=await Promise.all(P.map(p=>p.evaluate(()=>[G.phase,NET.code,!!NET.closedDone,!!document.querySelector('#iName,.ibt:not(.hold) .emb')]).catch(x=>'x '+x.message)));errs.push('end game button: phones did not return to start '+JSON.stringify(st));}
 const AUD=new Set();for(const p of P){try{(await p.evaluate(()=>[..._aud.keys()])).forEach(k=>AUD.add(k));}catch(e){}}console.log('AUDIT',JSON.stringify([...AUD]));AUD.forEach(k=>errs.push('layout: '+k));const bad=errs.filter(e=>!/404/.test(e));console.log('errors',bad.slice(0,20));await b.close();process.exit(fin.every(x=>x.startsWith('end'))&&!bad.length?0:1);})().catch(e=>{console.log('FATAL',e.message);console.log('errors',JSON.stringify(globalThis.ERRS||[]).slice(0,3000));process.exit(1)});
