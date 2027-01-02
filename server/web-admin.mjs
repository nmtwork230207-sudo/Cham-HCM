import {createHmac, randomBytes, scrypt, timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {ipKeyGenerator,rateLimit} from 'express-rate-limit';
import {problem} from './storage.mjs';

const derive=promisify(scrypt);
const cookie='__Host-cham_admin';
const flags={secure:true,httpOnly:true,sameSite:'strict',path:'/'};
const ttl=4*3600*1000, windowMs=10*60*1000;

export function webConfig(env=process.env){
  const origin=env.PUBLIC_URL?.replace(/\/$/,'');
  if(env.VERCEL_ENV!=='production'||env.STORAGE!=='supabase'||!origin?.startsWith('https://')||
    new URL(origin).origin!==origin||!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(env.SUPABASE_URL)||
    !env.SUPABASE_SECRET_KEY?.startsWith('sb_secret_'))throw Error('Invalid production environment');
  const {salt,hash}=JSON.parse(env.CHAM_ADMIN_AUTH);
  if(!/^[\w-]{43}$/.test(salt)||!/^([a-f0-9]{128})$/.test(hash))throw Error('Missing admin credentials');
  return {origin,local:false,web:true,storage:'supabase',url:env.SUPABASE_URL,key:env.SUPABASE_SECRET_KEY,salt,hash};
}

// Only short-lived login state. No passwords, raw cookies or IP addresses go into Storage.
function securityStore({url,key,hash}){
  const base=url+'/storage/v1/object/';
  const path=id=>'cham-private/admin-v1/'+id+'.json';
  const headers={apikey:key,'Content-Type':'application/json','Cache-Control':'no-store'};
  async function call(method,route,body){
    const r=await fetch(base+route,{method,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000),
      headers:{...headers,...(method==='POST'?{'x-upsert':'true'}:{})},body:JSON.stringify(body)});
    const result=await r.json().catch(()=>null);
    if(method==='GET'&&(r.status===404||(r.status===400&&(result?.error==='not_found'||result?.statusCode==='404'))))return null;
    if(!r.ok||!result)throw problem(503,'Chưa xác minh được phiên đăng nhập. Hãy thử lại.');
    return result;
  }
  return {
    id:value=>createHmac('sha256',hash).update(value).digest('hex'),
    get:id=>call('GET','authenticated/'+path(id)+'?v='+randomBytes(8).toString('hex')),
    put:(id,value)=>call('POST',path(id),value),
    remove:id=>call('DELETE','cham-private',{prefixes:['admin-v1/'+id+'.json']})
  };
}

function ticket(header,db){
  const token=header?.split(/;\s*/).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1);
  return /^[\w-]{43}$/.test(token)?'session/'+db.id(token):null;
}
export async function activeAdmin(header,config){
  const db=securityStore(config),id=ticket(header,db);
  return !!id&&(await db.get(id))?.expires>Date.now();
}

export function webAuthentication(app,config){
  const db=securityStore(config);
  // Vercel replaces this header at its edge. Group IPv6 addresses by network.
  const source=req=>ipKeyGenerator((req.get('x-vercel-forwarded-for')||req.get('x-forwarded-for')||req.ip).split(',')[0].trim());
  const limit=rateLimit({windowMs,limit:10,keyGenerator:source,legacyHeaders:false,standardHeaders:'draft-8',
    message:{error:'Đã thử quá nhiều lần. Hãy chờ 10 phút.'}});
  app.use('/api',(req,res,next)=>{
    if(!['GET','HEAD'].includes(req.method)&&(req.get('Origin')!==config.origin||req.get('X-Cham')!=='1'))
      return next(problem(403,'Hãy mở lại trang quản trị CHẠM.'));
    next();
  });
  app.get('/api/session',async(req,res)=>{
    const authenticated=await activeAdmin(req.headers.cookie,config);
    res.json({setup:false,authenticated,role:authenticated?'admin':null,web:true});
  });
  app.post('/api/login',limit,async(req,res)=>{
    const {password,create}=req.body||{};
    if(create||typeof password!=='string'||!password||password.length>256)throw problem(400,'Mật khẩu không hợp lệ.');
    const id='attempt/'+db.id('ip:'+source(req));
    const last=await db.get(id);
    const state=last?.until>Date.now()?last:{count:0,until:Date.now()+windowMs};
    if(state.count>=8)throw problem(429,'Đã thử quá nhiều lần. Hãy chờ 10 phút.');
    const value=await derive(password,config.salt,64);
    if(!timingSafeEqual(value,Buffer.from(config.hash,'hex'))){
      await db.put(id,{count:state.count+1,until:state.until});
      throw problem(401,'Mật khẩu chưa đúng. Vui lòng thử lại.');
    }
    if(last)await db.remove(id);
    const token=randomBytes(32).toString('base64url');
    await db.put('session/'+db.id(token),{expires:Date.now()+ttl});
    res.cookie(cookie,token,{...flags,maxAge:ttl}).json({authenticated:true,role:'admin'});
  });
  app.post('/api/logout',async(req,res)=>{
    const id=ticket(req.headers.cookie,db);
    if(id)await db.remove(id);
    res.clearCookie(cookie,flags).json({authenticated:false});
  });
  app.use('/api/admin',async(req,res,next)=>{
    if(!await activeAdmin(req.headers.cookie,config))throw problem(401,'Vui lòng đăng nhập lại để tiếp tục.');
    next();
  });
}
