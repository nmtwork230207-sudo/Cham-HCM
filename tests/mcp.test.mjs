import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { build } from '../server/app.mjs';
import { root, settings } from '../server/config.mjs';

test('MCP HTTP and stdio: authentication, private draft, validation, conflicts, publication and restore',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'cham-mcp-'));
  const token='test-token-for-mcp-integration-only-123456789';
  const config=settings({PORT:'4396',DATA_DIR:dir,MCP_TOKEN:token});
  const {app,store,editor}=await build(config);
  const http=app.listen(config.port,config.host);
  await once(http,'listening');
  const client=new Client({name:'test',version:'1'});
  const transport=new StreamableHTTPClientTransport(new URL(config.origin+'/mcp'),{requestInit:{headers:{Authorization:'Bearer '+token}}});
  const local=new Client({name:'stdio-test',version:'1'});
  t.after(async()=>{
    await client.close();await local.close();
    http.close();await once(http,'close');store.close();
    await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});
  });
  assert.equal((await fetch(config.origin+'/mcp',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,401);
  assert.equal((await fetch(config.origin+'/mcp',{method:'POST',headers:{Authorization:'Bearer '+token,Origin:'https://untrusted.example','Content-Type':'application/json'},body:'{}'})).status,403);
  await client.connect(transport);
  const tools=await client.listTools();
  assert.ok(tools.tools.some(t=>t.name==='cham_publish'&&t.annotations.destructiveHint));
  const call=async(name,args={})=>{
    const result=await client.callTool({name,arguments:args});
    assert.ok(!result.isError,JSON.stringify(result));
    return result.structuredContent.result;
  };
  const initial=await call('cham_read');
  assert.equal(initial.rev,1);
  const path='site.home.greeting';
  const title='MCP integration test';
  const draft=await call('cham_update',{rev:1,changes:[{path,value:title}]});
  assert.equal(draft.rev,2);assert.equal(draft.published,false);
  assert.notEqual((await editor.publicView()).data.site.home.greeting,title);
  const conflict=await client.callTool({name:'cham_update',arguments:{rev:1,changes:[{path,value:'stale'}]}});
  assert.equal(conflict.isError,true);assert.equal(JSON.parse(conflict.content[0].text).status,409);
  const invalid=await client.callTool({name:'cham_update',arguments:{rev:2,changes:[{path:'site.display.columns',value:999}]}});
  assert.equal(invalid.isError,true);assert.equal(JSON.parse(invalid.content[0].text).status,422);
  const protectedPath=await client.callTool({name:'cham_update',arguments:{rev:2,changes:[{path:'__proto__.polluted',value:true}]}});
  assert.equal(protectedPath.isError,true);assert.equal({}.polluted,undefined);
  assert.equal((await client.callTool({name:'cham_publish',arguments:{rev:2}})).isError,true);
  const image=await call('cham_upload_image',{name:'MCP image',base64:(await readFile(join(root,'assets/images/book-bup-sen-xanh.jpg'))).toString('base64')});
  assert.ok(image.url.startsWith('/media/'));
  assert.equal((await fetch(config.origin+image.url)).status,404);
  assert.ok((await call('cham_images')).some(x=>x.url===image.url));
  await call('cham_publish',{rev:2,confirm:true});
  assert.equal((await editor.publicView()).data.site.home.greeting,title);
  const resources=await client.listResources();
  assert.equal(resources.resources[0].uri,'cham://structure');
  assert.equal(JSON.parse((await client.readResource({uri:'cham://structure'})).contents[0].text).rev,3);

  // A separate process shares storage. Its publish must refresh the web server's cached public content.
  await local.connect(new StdioClientTransport({command:process.execPath,args:[join(root,'server/stdio.mjs')],env:{...process.env,DATA_DIR:dir,PORT:'4396',STORAGE:'sqlite',HOST:'127.0.0.1',PUBLIC_URL:'http://127.0.0.1:4396'},stderr:'pipe'}));
  const restored=await local.callTool({name:'cham_restore',arguments:{rev:3,target:1}});
  assert.equal(restored.structuredContent.result.rev,4);
  assert.equal((await editor.publicView()).data.site.home.greeting,title);
  const published=await local.callTool({name:'cham_publish',arguments:{rev:4,confirm:true}});
  assert.equal(published.structuredContent.result.rev,5);
  assert.equal((await editor.publicView()).data.site.home.greeting,initial.data.site.home.greeting);
  assert.equal((await call('cham_history')).length,5);
  const first={tenBai:'Giờ đọc sách ở sân trường',noiDung:'Một trang sách mở ra.',tacGia:'Lớp thử'};
  const draftPost=await call('cham_viet_nhap',first);
  assert.equal(draftPost.phienBan,6);
  assert.match(draftPost.chuyenMuc,/Không gian trường em/);
  assert.equal((await call('cham_viet_nhap',first)).phienBan,6);
  const found=await call('cham_tim_bai',{tuKhoa:'gio doc sach o san truong'});
  assert.equal(found.tong,1);
  assert.equal(found.noiDung,first.noiDung);
  assert.equal((await call('cham_tim_bai',{tuKhoa:first.tenBai,dangTrenWeb:true})).tong,0);
  const change={phienBan:6,maBai:draftPost.maBai,noiDung:'Sau giờ ra chơi.'};
  await call('cham_sua_nhap',change);
  const stale=await client.callTool({name:'cham_sua_nhap',arguments:change});
  assert.equal(stale.isError,true);
  assert.equal((await store.latest(false)).published,false);
  assert.equal((await call('cham_tim_bai',{tuKhoa:first.tenBai})).noiDung,change.noiDung);
  assert.equal((await editor.publicView()).rev,5);
  for(const khu of ['Lời Bác sáng đời ta','Không gian trường em','Tự hào Thành phố Bác']){
    for(const muc of ['Sáng tác','Sưu tầm'])await call('cham_viet_nhap',{...first,tenBai:'Kiểm thử chuyên mục',khu,muc});
  }
  assert.equal((await editor.publicView()).rev,5);
});

test('MCP OAuth discovery and JWT issuer, audience, subject, scope and expiry checks',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'cham-oauth-'));
  const issuer='https://auth.example.test';
  const config=settings({PORT:'4397',DATA_DIR:dir,MCP_ISSUER:issuer,MCP_JWKS_URL:issuer+'/jwks',MCP_ADMIN_SUBJECT:'teacher'});
  const {publicKey,privateKey}=await generateKeyPair('ES256');
  const jwk={...await exportJWK(publicKey),kid:'test-key',alg:'ES256',use:'sig'};
  const nativeFetch=globalThis.fetch;
  globalThis.fetch=(url,options)=>String(url)===issuer+'/jwks'?Promise.resolve(new Response(JSON.stringify({keys:[jwk]}),{headers:{'Content-Type':'application/json'}})):nativeFetch(url,options);
  const {app,store}=await build(config);
  const http=app.listen(config.port,config.host);
  await once(http,'listening');
  t.after(async()=>{globalThis.fetch=nativeFetch;http.close();await once(http,'close');store.close();await rm(dir,{recursive:true,force:true});});
  const noAuth=await fetch(config.origin+'/mcp');
  assert.equal(noAuth.status,401);
  assert.match(noAuth.headers.get('www-authenticate'),/resource_metadata=/);
  const metadata=await (await fetch(config.origin+'/.well-known/oauth-protected-resource/mcp')).json();
  assert.equal(metadata.resource,config.origin+'/mcp');assert.deepEqual(metadata.authorization_servers,[issuer]);
  async function signed(overrides={}){
    return new SignJWT({scope:'cham:manage',iss:issuer,aud:config.origin+'/mcp',sub:'teacher',exp:Math.floor(Date.now()/1000)+300,...overrides}).setProtectedHeader({alg:'ES256',kid:'test-key'}).sign(privateKey);
  }
  for(const bad of [{iss:'https://other.example'},{aud:'https://other.example/mcp'},{sub:'other'},{scope:'read'},{exp:1}]){
    const res=await fetch(config.origin+'/mcp',{headers:{Authorization:'Bearer '+await signed(bad)}});
    assert.equal(res.status,401,JSON.stringify(bad));
  }
  const good=await fetch(config.origin+'/mcp',{headers:{Authorization:'Bearer '+await signed()}});
  assert.equal(good.status,405);
});
