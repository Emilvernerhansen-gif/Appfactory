import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { handleListings } from '../worker/index.mjs';
// Local dev server: static public/ + /api/listings through the same Worker code.
// FIXTURE=<file> serves that Boligsiden response at /__fixture/search/cases and points the Worker at it (offline tests).
const root=resolve('public'), port=Number(process.env.PORT||4173), fixture=process.env.FIXTURE;
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.json':'application/json; charset=utf-8'};
const base=fixture?`http://localhost:${port}/__fixture`:process.env.BOLIG_UPSTREAM;
http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');
if(fixture&&url.pathname==='/__fixture/search/cases'){res.writeHead(200,{'Content-Type':'application/json'}).end(await readFile(fixture));return;}
if(url.pathname==='/api/listings'){const r=await handleListings(new Request(new URL(req.url,`http://localhost:${port}`)),{cache:null,...(base&&{base})});res.writeHead(r.status,Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));return;}
const path=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!path.startsWith(root+sep)){res.writeHead(403).end();return;}const data=await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}).end(data);}catch{res.writeHead(404).end('Not found');}}).listen(port,'127.0.0.1',()=>console.log('http://localhost:'+port));
