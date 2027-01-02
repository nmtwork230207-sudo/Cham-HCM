import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exportJWK,generateKeyPair,SignJWT} from 'jose';
import {remote} from '../server/remote.mjs';
import {seed} from '../server/content.mjs';

test('Vercel MCP only accepts authorized OAuth requests and reads existing Supabase data without seeding',async t=>{
  const base='https://cham.example.org';
  const resource=base+'/mcp';
  const env={PUBLIC_URL:base,MCP_ISSUER:'https://identity.example.org',MCP_ADMIN_SUBJECT:'editor',
    MCP_JWKS_URL:'https://identity.example.org/jwks',SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co',
    SUPABASE_SECRET_KEY:'sb_secret_'+'x'.repeat(20),MCP_TOKEN:'unused'};
  const {privateKey,publicKey}=await generateKeyPair('ES256');
  const jwk={...await exportJWK(publicKey),kid:'local-test',alg:'ES256'};
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original;});
  const queries=[];
  globalThis.fetch=async(url,options={})=>{
    if(String(url)===env.MCP_JWKS_URL)return Response.json({keys:[jwk]});
    assert.equal(options.method,'GET');
    assert.equal(options.headers.apikey,env.SUPABASE_SECRET_KEY);
    assert.ok(String(url).startsWith(env.SUPABASE_URL+'/rest/v1/cham_revisions?'));
    queries.push(url);
    return Response.json([{rev:10,data:seed,published:true}]);
  };
  assert.throws(()=>remote({...env,MCP_ADMIN_SUBJECT:''}));
  const handler=remote(env);
  const meta=await handler.metadata(new Request(base+'/.well-known/oauth-protected-resource/mcp')).json();
  assert.equal(meta.resource,resource);
  assert.deepEqual(meta.authorization_servers,[env.MCP_ISSUER]);
  const req=async (token,method,params)=>handler.handle(new Request(resource,{method:'POST',
    headers:{'Content-Type':'application/json',accept:'application/json, text/event-stream',authorization:'Bearer '+token},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}));
  const denied=await req('unused','tools/list',{});
  assert.equal(denied.status,401);assert.match(denied.headers.get('www-authenticate'),/resource_metadata/);
  assert.equal(queries.length,0);
  const token=await new SignJWT({scope:'cham:manage'}).setSubject(env.MCP_ADMIN_SUBJECT)
    .setAudience(resource).setIssuer(env.MCP_ISSUER).setExpirationTime('2m')
    .setProtectedHeader({alg:'ES256',kid:'local-test'}).sign(privateKey);
  const tools=await (await req(token,'tools/list',{})).json();
  assert.equal(tools.result.tools.length,17);
  for(const tool of tools.result.tools.filter(t=>t.name.startsWith('cham_upload_'))){
    assert.equal(tool.inputSchema.properties.base64.maxLength,4194304);
    assert.match(tool.description,/3 MB/);
  }
  const result=await (await req(token,'tools/call',{name:'cham_read',arguments:{path:'brand.name'}})).json();
  assert.equal(result.result.structuredContent.result.rev,10);
  assert.equal(result.result.structuredContent.result.data,seed.brand.name);
  assert.equal(queries.length,1);
});
