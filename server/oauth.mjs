import express from 'express';
import {randomBytes} from 'node:crypto';
import {EncryptJWT,jwtDecrypt} from 'jose';
import {mcpAuthRouter,createOAuthMetadata} from '@modelcontextprotocol/sdk/server/auth/router.js';
import {InvalidClientMetadataError,InvalidGrantError,InvalidScopeError,InvalidTargetError} from '@modelcontextprotocol/sdk/server/auth/errors.js';
import {grantStore,permission} from './grants.mjs';

const randomID=()=>randomBytes(16).toString('hex');
const redirect='https://chatgpt.com/connector_platform_oauth_redirect';
const cookie='__Host-cham_oauth';
const allowed=uri=>uri===redirect||/^https:\/\/chatgpt\.com\/connector\/oauth\/[a-zA-Z0-9_-]{1,160}$/.test(uri);
const scope='cham:connect';
function page(id,note=''){
  return '<!DOCTYPE html><html lang="vi"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Duyệt kết nối CHẠM</title>'+
    '<style>body{background:#f6f0e4;color:#38240f;font:17px/1.6 system-ui;margin:0}main{max-width:520px;margin:7vh auto;padding:28px;background:#fbf8f1;border-top:4px solid #8a5f1f}h1{font:600 30px Georgia;color:#9a2b22}code{display:block;background:#ede4d3;padding:14px;user-select:all;overflow-wrap:anywhere}button{padding:12px 18px;background:#9a2b22;color:white;border:0;font:inherit;border-radius:6px;margin:8px 8px 0 0;cursor:pointer}button+button{background:#684614}</style>'+
    '<main><h1>Kết nối ChatGPT với CHẠM</h1><p>Quản trị viên chọn quyền chỉ đọc trang đã đăng hoặc quản lý nội dung và hộp thư trong 30 ngày. Chỉ duyệt yêu cầu do bạn khởi tạo.</p>'+
    '<p>Chép mã này vào <b>Hệ thống → MCP AI</b> trên trang quản trị CHẠM và duyệt yêu cầu trong 5 phút.</p><code>'+id+'</code>'+
    '<p role="status">'+note+'</p><form method="post" action="/confirm"><input type="hidden" name="id" value="'+id+'"><button name="action" value="continue">Đã duyệt, tiếp tục</button><button name="action" value="deny">Từ chối</button></form></main></html>';
}
export function builtIn(env,db=grantStore({url:env.SUPABASE_URL,key:env.SUPABASE_SECRET_KEY})){
  const origin=env.PUBLIC_URL;
  if(!/^https:\/\/[a-z0-9.-]+$/.test(origin)||!/^sb_secret_/.test(env.SUPABASE_SECRET_KEY)||
    !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(env.SUPABASE_URL)||!/^[\w-]{43}$/.test(env.CHAM_OAUTH_KEY))throw Error('OAuth chưa cấu hình.');
  const key=Buffer.from(env.CHAM_OAUTH_KEY,'base64url');
  const issuer=origin+'/',resource=origin+'/mcp';
  const seal=(type,value,seconds)=>new EncryptJWT({...value,type}).setProtectedHeader({alg:'dir',enc:'A256GCM'})
    .setIssuer(issuer).setAudience(resource).setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)+seconds).encrypt(key);
  async function open(type,value){
    try{
      const {payload}=await jwtDecrypt(value,key,{issuer,audience:resource,keyManagementAlgorithms:['dir'],contentEncryptionAlgorithms:['A256GCM'],requiredClaims:['exp','iat']});
      if(payload.type===type)return payload;
    }catch{}
    throw new InvalidGrantError('Phiên kết nối không hợp lệ hoặc đã hết hạn.');
  }
  async function active(id){
    const [decision,revoked]=await Promise.all([db.read('decision',id),db.read('revoked',id)]);
    return !revoked&&permission(decision);
  }
  async function consume(id) {
    try{await db.create('used',id,{at:Date.now()});}
    catch{throw new InvalidGrantError('Mã đã được sử dụng hoặc không thể xác minh.');}
  }
  function target(url){if(url&&url.href!==resource)throw new InvalidTargetError();}
  async function tokens(client,grant){
    if(grant.client!==client.client_id||!await active(grant.id))throw new InvalidGrantError();
    await consume(grant.once);
    const info={id:grant.id,client:grant.client,scope};
    return {access_token:await seal('access',info,900),expires_in:900,scope,token_type:'Bearer',
      refresh_token:await seal('refresh',{...info,once:randomID()},2592000)};
  }
  const provider={
    clientsStore:{
      async registerClient(meta){
        if(!meta.redirect_uris?.length||meta.redirect_uris.length>4||!meta.redirect_uris.every(allowed))throw new InvalidClientMetadataError('Chỉ hỗ trợ đường dẫn trả về của ChatGPT.');
        const client={redirect_uris:meta.redirect_uris,client_secret:meta.client_secret,client_secret_expires_at:meta.client_secret_expires_at,token_endpoint_auth_method:meta.token_endpoint_auth_method};
        return {...meta,client_id:await seal('client',{client},31536000)};
      },
      async getClient(client_id){
        try{return {...(await open('client',client_id)).client,client_id};}catch{return undefined;}
      }
    },
    async authorize(client,p,res){
      target(p.resource);
      if(p.scopes.some(s=>s!==scope))throw new InvalidScopeError();
      if(!allowed(p.redirectUri)||!p.state||p.state.length>1000||!/^[\w-]{43}$/.test(p.codeChallenge))throw new InvalidGrantError();
      const id=randomID();
      const ticket=await seal('request',{id,client:client.client_id,redirect:p.redirectUri,state:p.state,challenge:p.codeChallenge},300);
      if(ticket.length>3900)throw new InvalidGrantError();
      await db.create('request',id,{expires:Date.now()+300000,redirect:p.redirectUri});
      res.cookie(cookie,ticket,{httpOnly:true,secure:true,sameSite:'lax',maxAge:300000,path:'/'});
      res.type('html').send(page(id));
    },
    async challengeForAuthorizationCode(client,code){
      const grant=await open('code',code);
      if(client.client_id!==grant.client)throw new InvalidGrantError();
      return grant.challenge;
    },
    async exchangeAuthorizationCode(client,code,verifier,uri,url){
      target(url);
      const grant=await open('code',code);
      if(uri!==grant.redirect)throw new InvalidGrantError();
      return tokens(client,grant);
    },
    async exchangeRefreshToken(client,token,scopes,url){
      target(url);
      if(scopes?.some(s=>s!==scope))throw new InvalidScopeError();
      return tokens(client,await open('refresh',token));
    },
    async revokeToken(client,{token}){
      for(const type of ['access','refresh']){
        const grant=await open(type,token).catch(()=>null);
        if(grant?.client===client.client_id&&await active(grant.id))await db.create('revoked',grant.id,{at:Date.now()});
      }
    }
  };
  const options={provider,issuerUrl:new URL(issuer),resourceServerUrl:new URL(resource),scopesSupported:[scope],resourceName:'CHẠM',clientRegistrationOptions:{clientSecretExpirySeconds:0}};
  const app=express();
  app.disable('x-powered-by');
  app.set('trust proxy',1);
  app.use((req,res,next)=>{
    res.set({'Cache-Control':'private, no-store','Referrer-Policy':'strict-origin','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self' https://chatgpt.com; base-uri 'none'"});
    if(Number(req.get('content-length'))>16000)return res.sendStatus(413);
    const redirectResponse=res.redirect.bind(res);
    res.redirect=(status,location)=>{
      const u=new URL(location);
      if(u.origin!=='https://chatgpt.com')return res.sendStatus(400);
      u.searchParams.set('iss',issuer);
      return redirectResponse(status,u.href);
    };
    next();
  });
  app.get('/.well-known/oauth-authorization-server',(req,res)=>res.json({...createOAuthMetadata(options),authorization_response_iss_parameter_supported:true}));
  app.post('/confirm',express.urlencoded({extended:false,limit:'4kb'}),async(req,res)=>{
    if(req.get('origin')!==origin)return res.sendStatus(403);
    const ticket=req.get('cookie')?.split(/;\s*/).find(s=>s.startsWith(cookie+'='))?.slice(cookie.length+1);
    const p=await open('request',ticket).catch(()=>null);
    if(!p||req.body.id!==p.id)return res.status(400).send('Phiên đã hết hạn. Hãy kết nối lại từ ChatGPT.');
    const back=new URL(p.redirect);
    back.searchParams.set('state',p.state);
    const decision=await db.read('decision',p.id);
    if(req.body.action==='deny'||decision?.approved===false){
      await db.create('revoked',p.id,{at:Date.now()});
      back.searchParams.set('error','access_denied');
    } else {
      if(!decision)return res.type('html').send(page(p.id,'Đang chờ quản trị viên duyệt mã này.'));
      if(!permission(decision)||await db.read('revoked',p.id))return res.sendStatus(403);
      await consume(p.id);
      back.searchParams.set('code',await seal('code',{id:p.id,client:p.client,redirect:p.redirect,challenge:p.challenge,once:randomID()},90));
    }
    res.clearCookie(cookie,{httpOnly:true,secure:true,sameSite:'lax',path:'/'});
    res.redirect(303,back.href);
  });
  app.use(mcpAuthRouter(options));
  app.use((err,req,res,next)=>{if(!res.headersSent)res.status(err.status||500).json({error:'invalid_request'});});
  return {app,discovery:{resource,authorization_servers:[issuer],scopes_supported:[scope],bearer_methods_supported:['header'],resource_name:'CHẠM'},
    challenge:'Bearer resource_metadata="'+origin+'/.well-known/oauth-protected-resource/mcp", scope="'+scope+'"',
    async authorized(header) {
      const token=header?.match(/^Bearer (\S+)$/i)?.[1];
      const grant=await open('access',token).catch(()=>null);
      return grant?.scope===scope&&await active(grant.id);
    }
  };
}
