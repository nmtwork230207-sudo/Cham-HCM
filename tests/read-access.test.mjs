import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomBytes,createHash} from 'node:crypto';
import express from 'express';
import {authentication} from '../server/auth.mjs';
import {settings} from '../server/config.mjs';
import {adminGrants} from '../server/grants.mjs';
import {builtIn} from '../server/oauth.mjs';
import {remote} from '../server/remote.mjs';
import {seed} from '../server/content.mjs';

// Live mode only permits GETs on the published revision. All authorization
// records and keys stay isolated, even with a production .env on this PC.
test('Local admin approves only the public view, read via MCP, revoke and verify',async t=>{
  const live=process.env.CHAM_TEST_LIVE_READ==='1';
  const c=live?settings():{url:'https://abcdefghijklmnopqrst.supabase.co',key:'sb_secret_'+'t'.repeat(24)};
  const site='https://chamhcm.vercel.app',resource=site+'/mcp';
  const env={PUBLIC_URL:site,SUPABASE_URL:c.url,SUPABASE_SECRET_KEY:c.key,CHAM_OAUTH_KEY:randomBytes(32).toString('base64url')};
  const records=new Map(),original=globalThis.fetch;
  const oauth=builtIn(env),handler=remote(env);
  const app=express(),server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{globalThis.fetch=original;server.close();});
  const local='http://127.0.0.1:'+server.address().port;
  const config={...c,dir:'.',port:server.address().port,local:true,origin:local,password:randomBytes(24).toString('hex'),storage:'supabase'};
  app.use(express.json());
  await authentication(app,config);
  adminGrants(app,config);
  app.use(oauth.app);
  app.use((err,req,res,next)=>res.sendStatus(err.status||500));
  let reads=0;
  globalThis.fetch=async(url,options={})=>{
    if(url.startsWith(local+'/'))return original(url,options);
    if(url===c.url+'/rest/v1/cham_revisions?order=rev.desc&limit=1&published=eq.true'){
      assert.equal(options.method,'GET');reads++;
      if(live)return original(url,options);
      const data=structuredClone(seed);data.loiBac.bands[0].hidden=true;
      return Response.json([{rev:11,data,published:true}]);
    }
    assert.ok(url.startsWith(c.url+'/storage/v1/object/'));
    const path=new URL(url).pathname.split('/oauth-v1/')[1];
    assert.ok(path);
    if(options.method==='PUT'){
      assert.ok(path.startsWith('decision/')&&records.has(path));
      records.set(path,JSON.parse(options.body));return Response.json({ok:true});
    }
    if(options.method==='POST'){
      if(records.has(path))return new Response(null,{status:409});
      records.set(path,JSON.parse(options.body));return Response.json({ok:true});
    }
    return records.has(path)?Response.json(records.get(path)):new Response(null,{status:404});
  };
  const post=(path,body,cookie='')=>fetch(local+path,{method:'POST',headers:{'Content-Type':'application/json','X-Cham':'1',origin:local,cookie},body:JSON.stringify(body)});
  const redirect_uri='https://chatgpt.com/connector_platform_oauth_redirect';
  const {client_id}=await (await post('/register',{redirect_uris:[redirect_uri],token_endpoint_auth_method:'none'})).json();
  assert.ok(client_id);
  const verifier=randomBytes(40).toString('base64url');
  const params=new URLSearchParams({client_id,redirect_uri,resource,state:'read-test',response_type:'code',scope:'cham:connect',
    code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')});
  const start=await fetch(local+'/authorize?'+params,{redirect:'manual'});
  assert.equal(start.status,200);
  const id=(await start.text()).match(/<code>([a-f0-9]{32})<\/code>/)[1];
  const cookie=start.headers.get('set-cookie').split(';')[0];
  const confirm=()=>fetch(local+'/confirm',{method:'POST',redirect:'manual',headers:{origin:site,cookie},body:new URLSearchParams({id,action:'continue'})});
  assert.equal((await confirm()).status,200);
  assert.equal((await post('/api/admin/grants',{id,action:'read'})).status,401);
  const login=await post('/api/login',{password:config.password});
  const session=login.headers.get('set-cookie').split(';')[0];
  const grant=action=>post('/api/admin/grants',{id,action},session);
  assert.equal((await grant('check')).status,200);
  assert.equal((await grant('read')).status,200);
  const change=(mode,confirm=true)=>post('/api/admin/grants',{id,action:'changeRole',mode,confirm},session);
  assert.equal((await change('manage')).status,409);
  const result=await confirm();assert.equal(result.status,303);
  const code=new URL(result.headers.get('location')).searchParams.get('code');
  const exchange=await fetch(local+'/token',{method:'POST',body:new URLSearchParams({client_id,code,resource,redirect_uri,grant_type:'authorization_code',code_verifier:verifier})});
  const {access_token}=await exchange.json();assert.ok(access_token);
  const request=(method,params={})=>handler.handle(new Request(resource,{method:'POST',headers:{
    'content-type':'application/json',accept:'application/json, text/event-stream',authorization:'Bearer '+access_token},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}));
  const tools=await (await request('tools/list')).json();
  assert.deepEqual(tools.result.tools.map(t=>t.name),['cham_read']);
  const call=async(name,args={})=>(await request('tools/call',{name,arguments:args})).json();
  for(const name of ['cham_viet_nhap','cham_sua_nhap','cham_tim_bai','cham_update','cham_publish','cham_inbox','cham_history']){
    const response=await call(name);
    assert.ok(response.error||response.result?.isError);
  }
  const response=await call('cham_read',{revision:99,published:false});
  const {data,rev}=response.result.structuredContent.result;
  assert.equal(reads,1);
  if(live){
    const publicRes=await original(site+'/api/published');
    assert.equal(publicRes.headers.get('x-cham-storage'),'supabase');
    const web=await publicRes.json();
    assert.ok(rev===web.rev&&JSON.stringify(data)===JSON.stringify(web.data),'MCP data must match the published site');
    t.diagnostic('Supabase and website agree on public revision '+rev+' ('+Buffer.byteLength(JSON.stringify(data))+' bytes)');
  }else{
    assert.equal(rev,11);
    assert.equal(data.loiBac.bands.length,seed.loiBac.bands.length-1);
  }
  const until=records.get('decision/'+id+'.json').until;
  assert.equal((await change('manage',false)).status,400);
  assert.equal((await change('invalid')).status,400);
  assert.equal((await change('manage')).status,200);
  const full=await (await request('tools/list')).json();
  assert.ok(full.result.tools.some(t=>t.name==='cham_viet_nhap'));
  assert.equal(records.get('decision/'+id+'.json').until,until);
  assert.equal((await change('published')).status,200);
  assert.equal((await (await request('tools/list')).json()).result.tools.length,1);
  assert.equal((await grant('revoke')).status,200);
  assert.equal((await change('manage')).status,409);
  assert.equal((await request('tools/list')).status,401);
});
