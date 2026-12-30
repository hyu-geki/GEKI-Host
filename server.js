const http=require('http'),https=require('https');
const PORT=process.env.PORT||3000;
function cors(res){res.setHeader('Access-Control-Allow-Origin','https://hyu-geki.github.io');res.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type,X-Token,X-Filename')}
http.createServer((req,res)=>{
 cors(res);
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
 if(req.method==='GET'&&req.url==='/'){res.writeHead(200,{'Content-Type':'text/plain'});return res.end('GEKI Host API')}
 if(req.method!=='POST'||req.url!=='/upload'){res.writeHead(404);return res.end('not found')}
 const token=req.headers['x-token'],filename=decodeURIComponent(req.headers['x-filename']||'video.mp4');
 const length=Number(req.headers['content-length']||0);
 if(!token){res.writeHead(401,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'Falta a chave.'}))}
 if(!filename.toLowerCase().endsWith('.mp4')){res.writeHead(400,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'Só aceita MP4.'}))}
 if(length>300*1048576){res.writeHead(413,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'Passou de 300 MB.'}))}
 const ghHeaders={Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'GEKI-Host'};
 https.get({hostname:'api.github.com',path:'/repos/hyu-geki/GEKI-Host/releases/tags/v1',headers:ghHeaders},rel=>{
  let data='';rel.on('data',c=>data+=c);rel.on('end',()=>{
   if(rel.statusCode!==200){res.writeHead(401,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'Chave recusada pelo GitHub. Confira se copiou inteira.'}))}
   const release=JSON.parse(data);
   const safe=filename.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9._-]+/g,'-');
   const name=Date.now()+'-'+safe;
   const up=https.request({hostname:'uploads.github.com',path:'/repos/hyu-geki/GEKI-Host/releases/'+release.id+'/assets?name='+encodeURIComponent(name),method:'POST',headers:{...ghHeaders,'Content-Type':'video/mp4','Content-Length':length}},gh=>{
    let out='';gh.on('data',c=>out+=c);gh.on('end',()=>{
     try{const j=JSON.parse(out);
      if(gh.statusCode>=200&&gh.statusCode<300){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({link:j.browser_download_url}))}
      else{res.writeHead(gh.statusCode,{'Content-Type':'application/json'});res.end(JSON.stringify({error:j.message||'GitHub recusou o envio.'}))}
     }catch(e){res.writeHead(502,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Resposta estranha do GitHub.'}))}
    });
   });
   up.on('error',()=>{if(!res.headersSent){res.writeHead(502,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Conexão com o GitHub caiu.'}))}});
   req.pipe(up);
  });
 }).on('error',()=>{res.writeHead(502,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Não consegui falar com o GitHub.'}))});
}).listen(PORT,()=>console.log('GEKI Host API on',PORT));
