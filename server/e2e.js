// CI: serve the repo statically and play a full game with N virtual phones against the live game server (config.js).
const http=require('http'),fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const root=path.join(__dirname,'..'),N=process.argv[2]||'6';
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.mp4':'video/mp4','.mp3':'audio/mpeg'};
const srv=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));if(f.endsWith('/'))f+='index.html';
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});r.end(d);});}).listen(8799,()=>{
  fs.mkdirSync(path.join(root,'e2e-out'),{recursive:true});
  const p=spawn('node',[path.join(__dirname,'mp.js'),N,path.join(root,'e2e-out')+'/','http://localhost:8799/','hunter,cleric'],{stdio:'inherit'});
  p.on('exit',c=>{srv.close();process.exit(c);});});
