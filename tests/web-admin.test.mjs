import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {randomBytes,scryptSync} from 'node:crypto';
import handler from '../api/dashboard.mjs';
import {webConfig} from '../server/web-admin.mjs';

const password=randomBytes(20).toString('hex');
const salt=randomBytes(32).toString('base64url');
const env={VERCEL_ENV:'production',STORAGE:'supabase',PUBLIC_URL:'https://example.org',
  SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_'+'x'.repeat(25),
  CHAM_ADMIN_AUTH:JSON.stringify({salt,hash:scryptSync(password,salt,64).toString('hex')})};

test('Web dashboard fails closed on missing credentials, preview and insecure origins',()=>{
  for(const bad of [{CHAM_ADMIN_AUTH:''},{CHAM_ADMIN_AUTH:'{}'},{VERCEL_ENV:'preview'},{STORAGE:'sqlite'},
    {PUBLIC_URL:'http://example.org'},{SUPABASE_URL:'https://example.org'}]){
    assert.throws(()=>webConfig({...env,...bad}));
  }
});

test('Web dashboard enforces session, origin and role across Vercel instances without seeding',async t=>{
  const old={...process.env},realFetch=global.fetch,records=new Map();
  const server=createServer(handler).listen(0,'127.0.0.1');
  await once(server,'listening');
  const host='127.0.0.1:'+server.address().port;
  const origin='https://'+host;
  Object.assign(process.env,env,{PUBLIC_URL:origin});
  t.after(()=>{
    server.close();
    global.fetch=realFetch;
    for(const key of Object.keys(process.env))if(!(key in old))delete process.env[key];
    Object.assign(process.env,old);
  });
  global.fetch=async(url,options)=>{
    assert.equal(new URL(url).origin,env.SUPABASE_URL);
    assert.equal(options.headers.apikey,env.SUPABASE_SECRET_KEY);
    const path=new URL(url).pathname;
    if(path==='/rest/v1/cham_revisions'){
      assert.equal(options.method,'GET');
      return Response.json([{rev:1}]);
    }
    assert.ok(path.startsWith('/storage/v1/object/'));
    const file=path.split('/cham-private/')[1];
    if(options.method==='DELETE'){
      const [name]=JSON.parse(options.body).prefixes;
      assert.match(name,/^admin-v1\/(session|attempt)\/[a-f0-9]{64}\.json$/);
      records.delete(name);
      return Response.json([]);
    }
    assert.match(file,/^admin-v1\/(session|attempt)\/[a-f0-9]{64}\.json$/);
    if(options.method==='GET')return records.has(file)?Response.json(records.get(file)):Response.json({error:'not_found'},{status:400});
    assert.equal(options.method,'POST');
    records.set(file,JSON.parse(options.body));
    return Response.json({ok:true});
  };
  let cookie='';
  const call=(path,body,headers={})=>realFetch('http://'+host+'/api/'+path,{
    method:body?'POST':'GET',headers:{origin,'x-cham':'1',cookie,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  const login='dashboard?route=login';
  assert.equal((await call('admin/content')).status,401);
  assert.equal((await call('admin/grants',{action:'allow'})).status,401);
  assert.equal((await call('admin/content',{action:'publish'})).status,401);
  assert.equal((await call('admin/inbox')).status,401);
  assert.equal((await call('dashboard?route=../admin/content')).status,404);
  assert.equal((await call(login,{password},{origin:'https://other.example'})).status,403);
  assert.equal((await call(login,{password},{'x-cham':''})).status,403);
  assert.equal((await call(login,{password,create:true})).status,400);
  assert.equal((await call('login',{password:'wrong'})).status,401);
  const response=await call(login,{password});
  assert.equal(response.status,200);
  assert.match(response.headers.get('cache-control'),/no-store/);
  const value=response.headers.get('set-cookie');
  for(const flag of ['__Host-cham_admin=','Secure','HttpOnly','SameSite=Strict','Path=/'])assert.ok(value.includes(flag));
  cookie=value.split(';')[0];
  const session=await (await call('session')).json();
  assert.deepEqual(session,{authenticated:true,role:'admin',setup:false,web:true});
  assert.equal((await call('admin/connections')).status,200);
  assert.equal((await call('admin/inbox',{},{origin:'https://other.example'})).status,403);
  const state=[...records.values()].find(r=>r.expires);
  const expires=state.expires;
  state.expires=1;
  assert.equal((await call('admin/content')).status,401);
  state.expires=expires;
  assert.equal((await call('logout',{})).status,200);
  assert.equal((await call('admin/content')).status,401);
  assert.equal(records.size,0);
  for(let i=0;i<8;i++)assert.equal((await call(login,{password:'oops'},{'x-vercel-forwarded-for':'192.0.2.2'})).status,401);
  assert.equal((await call(login,{password},{'x-vercel-forwarded-for':'192.0.2.2'})).status,429);
});
