import {builtIn} from '../server/oauth.mjs';
const paths=['/authorize','/register','/token','/revoke','/confirm','/.well-known/oauth-authorization-server'];
let auth;
export default function handler(req,res){
  if(process.env.VERCEL_ENV!=='production')return res.writeHead(404).end();
  try {
    const url=new URL(req.url,process.env.PUBLIC_URL);
    if('https://'+req.headers.host!==process.env.PUBLIC_URL)return res.writeHead(403).end();
    const path=paths.includes(url.pathname)?url.pathname:'/'+url.searchParams.get('route');
    if(!paths.includes(path))return res.writeHead(404).end();
    url.searchParams.delete('route');
    req.url=path+url.search;
    auth??=builtIn(process.env).app;
    return auth(req,res);
  }catch{return res.writeHead(503).end();}
}
