const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000;
const DIR=process.env.DATA_DIR||'/data';
try{fs.mkdirSync(DIR,{recursive:true})}catch(e){}
const MAX=300*1048576, CAP=900*1048576;
const lastUpload={};
function cors(res){res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Methods','POST,GET,OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type,X-Filename')}
function json(res,code,obj){res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(obj))}
function used(){try{return fs.readdirSync(DIR).reduce((s,f)=>s+fs.statSync(path.join(DIR,f)).size,0)}catch(e){return 0}}
http.createServer((req,res)=>{
 cors(res);
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
 if(req.method==='GET'&&req.url==='/'){res.writeHead(200,{'Content-Type':'text/plain'});return res.end('GEKI Host API')}
 if(req.method==='GET'&&req.url.startsWith('/files/')){
  const name=path.basename(decodeURIComponent(req.url.slice(7)));
  const file=path.join(DIR,name);
  if(!fs.existsSync(file)){res.writeHead(404);return res.end('not found')}
  const size=fs.statSync(file).size,range=req.headers.range;
  if(range){const m=/bytes=(\d*)-(\d*)/.exec(range);let start=m[1]?+m[1]:0,end=m[2]?+m[2]:size-1;
   res.writeHead(206,{'Content-Type':'video/mp4','Content-Range':`bytes ${start}-${end}/${size}`,'Accept-Ranges':'bytes','Content-Length':end-start+1});
   return fs.createReadStream(file,{start,end}).pipe(res)}
  res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':size,'Accept-Ranges':'bytes'});
  return fs.createReadStream(file).pipe(res);
 }
 if(req.method!=='POST'||req.url!=='/upload'){res.writeHead(404);return res.end('not found')}
 const ip=(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
 const now=Date.now();
 if(lastUpload[ip]&&now-lastUpload[ip]<30000)return json(res,429,{error:'Espera um pouquinho e tenta de novo.'});
 const filename=decodeURIComponent(req.headers['x-filename']||'video.mp4');
 const length=Number(req.headers['content-length']||0);
 if(!filename.toLowerCase().endsWith('.mp4'))return json(res,400,{error:'Só aceita MP4.'});
 if(length>MAX)return json(res,413,{error:'Passou de 300 MB.'});
 if(used()+length>CAP)return json(res,507,{error:'O espaço do GEKI Host encheu por enquanto.'});
 lastUpload[ip]=now;
 const safe=filename.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9._-]+/g,'-');
 const name=crypto.randomBytes(4).toString('hex')+'-'+safe;
 const out=fs.createWriteStream(path.join(DIR,name));
 let received=0,failed=false;
 req.on('data',c=>{received+=c.length;if(received>MAX&&!failed){failed=true;out.destroy();fs.unlink(path.join(DIR,name),()=>{});json(res,413,{error:'Passou de 300 MB.'});req.destroy()}});
 req.pipe(out);
 out.on('finish',()=>{if(!failed)json(res,200,{link:'https://'+req.headers.host+'/files/'+encodeURIComponent(name)})});
 out.on('error',()=>{if(!failed)json(res,500,{error:'Não consegui guardar o vídeo.'})});
}).listen(PORT,()=>console.log('GEKI Host on',PORT,'dir',DIR));
