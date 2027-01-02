import {build} from '../server/app.mjs';
import {webConfig} from '../server/web-admin.mjs';

let service;
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(process.env.VERCEL_ENV!=='production')return res.writeHead(404).end();
  try{
    const config=webConfig();
    if('https://'+req.headers.host!==config.origin)return res.writeHead(403).end();
    const url=new URL(req.url,config.origin);
    const route=url.pathname==='/api/dashboard'?url.searchParams.get('route'):url.pathname.slice(5);
    if(!/^(?:session|login|logout|admin\/[a-z]+(?:\/[\da-f-]+(?:\/file)?)?)$/.test(route))return res.writeHead(404).end();
    req.url='/api/'+route;
    service??=build(config);
    const {app}=await service;
    return app(req,res);
  }catch{
    res.setHeader('Content-Type','application/json');
    res.writeHead(503).end(JSON.stringify({error:'Chưa kết nối được trang quản trị. Hãy thử lại sau.'}));
  }
}
