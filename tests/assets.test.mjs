import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {inventory,transfer} from '../scripts/static-assets.mjs';
import assets from '../server/assets.json' with {type:'json'};

const path='assets/empty.svg';
const example={[path]:assets[path]};
const config={url:'https://abcdefghijklmnopqrst.supabase.co',key:'sb_secret_'+'x'.repeat(20)};

test('All bundled assets match the versioned manifest, including local preview',async()=>{
  if(existsSync(new URL('../.git',import.meta.url)))assert.deepEqual(await inventory(),assets);
  assert.equal((await transfer(assets)).verified,Object.keys(assets).length);
});

test('Sync creates only missing private objects, verifies the bytes and never overwrites',async()=>{
  let stored;
  const methods=[];
  const request=async(url,{headers,method,body,redirect})=>{
    methods.push(method);
    assert.equal(redirect,'error');
    assert.equal(headers.apikey,config.key);
    assert.equal(url,config.url+'/storage/v1/object/'+(method==='GET'?'authenticated/':'')+'cham-private/assets/empty-'+assets[path]+'.svg');
    if(method==='GET')return stored?new Response(stored):Response.json({error:'not_found'},{status:400});
    assert.equal(headers['Content-Type'],'image/svg+xml');
    assert.equal(headers['x-upsert'],undefined);
    stored=body;
    return new Response();
  };
  assert.equal((await transfer(example,{config,request,sync:true})).uploaded,1);
  assert.equal((await transfer(example,{config,request,sync:true})).uploaded,0);
  stored='changed';
  await assert.rejects(transfer(example,{config,request,sync:true}),/không khớp/);
  assert.deepEqual(methods,['GET','POST','GET','GET','GET']);
});

test('Production never writes and sync stops on permission errors or unsafe paths',async()=>{
  const methods=[];
  const request=async(url,{method})=>{
    methods.push(method);
    return new Response(null,{status:methods.length===1?404:403});
  };
  await assert.rejects(transfer(example,{config,request}),/404/);
  await assert.rejects(transfer(example,{config,request,sync:true}),/403/);
  await assert.rejects(transfer({'assets/../secret.js':assets[path]},{config,request}),/danh sách/);
  await assert.rejects(transfer({},{config,request}),/trống/);
  assert.deepEqual(methods,['GET','GET']);
});
