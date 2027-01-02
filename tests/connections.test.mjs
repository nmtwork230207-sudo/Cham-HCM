import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {checkProject,saveSettings} from '../server/connection-check.mjs';

test('Supabase helper checks only the expected project with read-only calls and refuses a public bucket',async()=>{
  const project='https://abcdefghijklmnopqrst.supabase.co';
  const key='sb_secret_'+'x'.repeat(20);
  const calls=[];
  let isPublic=false;
  const mock=async(url,options)=>{
    assert.ok(url.startsWith(project+'/'));
    assert.equal(options.method||'GET','GET');
    assert.equal(options.redirect,'error');
    assert.deepEqual(options.headers,{apikey:key});
    calls.push(url);
    return Response.json(url.includes('bucket')?{id:'cham-private',public:isPublic}:url.includes('revisions')?[{rev:5}]:[]);
  };
  await assert.rejects(checkProject(project+'.example.org',key,mock));
  await assert.rejects(checkProject(project,'sb_publishable_test',mock));
  assert.equal(calls.length,0);
  assert.deepEqual(await checkProject(project+'/',key,mock),{url:project,rev:5});
  assert.equal(calls.length,4);
  isPublic=true;
  await assert.rejects(checkProject(project,key,mock),/riêng tư/);
  await assert.rejects(checkProject(project,key,async()=>new Response(null,{status:403})),/từ chối/);
});
test('Saving storage preferences leaves other settings intact and keeps project files in sync',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'cham-connect-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const path=join(dir,'.env');
  await writeFile(path,'PORT=4318\r\nSTORAGE=sqlite\r\nSUPABASE_URL=\r\nMCP_TOKEN=existing\r\n');
  await saveSettings(path,{STORAGE:'supabase',SUPABASE_URL:'https://test.example',SUPABASE_SECRET_KEY:'private'});
  const read=await readFile(path,'utf8');
  assert.ok(read.includes('PORT=4318')&&read.includes('MCP_TOKEN=existing')&&read.includes('STORAGE=supabase'));
  assert.equal((read.match(/SUPABASE_URL=/g)||[]).length,1);
  await assert.rejects(saveSettings(path,{STORAGE:'sqlite\nHOST=changed'}));
  assert.equal(await readFile(path,'utf8'),read);
  assert.equal(await readFile('admin/cham-schema.sql','utf8'),await readFile('supabase/schema.sql','utf8'));
});
