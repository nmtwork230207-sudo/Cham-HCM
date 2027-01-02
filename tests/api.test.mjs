import assets from '../server/assets.json' with {type:'json'};
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { build } from '../server/app.mjs';
import { settings } from '../server/config.mjs';
import { seed, validate } from '../server/content.mjs';
import catalog from '../js/catalog.js';
import {triangle} from './fixture.mjs';

test('Old backups receive audio and model controls without changing the original recording',()=>{
  const old=structuredClone(seed);
  delete old.site.modelMeta.nharong.lighting;
  delete old.loiBac.bands[1].quoteGroups[0].quotes[0].audioSrc;
  assert.deepEqual(validate(old,true),seed);
  old.site.modelMeta.nharong.tilt=100;
  assert.throws(()=>validate(old,true));
});

test('Approved content, links and embedded video',()=>{
  validate(seed,true);
  const hidden=structuredClone(seed);
  hidden.site.connect.sections[1].hidden=true;
  hidden.loiBac.bands[1].hidden=true;
  const visible=catalog.published(hidden);
  assert.deepEqual(visible.initialReflections,[]);
  assert.equal(visible.loiBac.bands.some(b=>b.id==='lb-d2'),false);
  assert.deepEqual(catalog.published(hidden,'kn-cam-nhan').initialReflections,seed.initialReflections);
  assert.ok(hidden.initialReflections.length);
  assert.equal(Object.values(seed).flatMap(v=>v.bands||[]).length,27);
  const id='abcdefg1234';
  for (const src of ['https://youtu.be/'+id,'https://www.youtube.com/watch?v='+id,
    '<iframe width="400" src="https://youtube.com/embed/'+id+'" allowfullscreen></iframe>']) {
    assert.equal(catalog.embed(src),'https://www.youtube-nocookie.com/embed/'+id);
  }
  assert.equal(catalog.embed('https://drive.google.com/file/d/abcdefghi123/view?usp=sharing'),'https://drive.google.com/file/d/abcdefghi123/preview');
  assert.equal(catalog.embed('https://vimeo.com/12345678'),'https://player.vimeo.com/video/12345678');
  assert.equal(catalog.embed('https://youtube.com.invalid/watch?v='+id),'');
  assert.equal(catalog.embed('<script>alert(1)</script>'),'');
  for(const apply of [d=>d.quizQuestions[0].answer=5,d=>d.site.home.backgrounds[0]='invalid',d=>d.channels[0].url='javascript:void(0)',d=>d.loiBac.bands.pop()]) {
    const d=structuredClone(seed);apply(d);assert.throws(()=>validate(d,true));
  }
});

test('Server settings require a private HTTPS deployment and strong credentials',()=>{
  assert.throws(()=>settings({HOST:'0.0.0.0',PORT:'4317'}),/HTTPS/);
  assert.throws(()=>settings({HOST:'0.0.0.0',PORT:'4317',PUBLIC_URL:'https://cham.example',ADMIN_PASSWORD:'short'}),/14 ký tự/);
  assert.throws(()=>settings({HOST:'0.0.0.0',PORT:'4317',PUBLIC_URL:'http://cham.example',ADMIN_PASSWORD:'long-enough-password'}),/HTTPS/);
  assert.throws(()=>settings({STORAGE:'other'}),/STORAGE/);
  assert.throws(()=>settings({DATA_DIR:'assets/private'}),/DATA_DIR/);
  assert.throws(()=>settings({PORT:'4317x'}),/PORT/);
  assert.throws(()=>settings({MCP_TOKEN:'too-short'}),/MCP_TOKEN/);
  assert.equal(settings({}).local,true);
});

test('Private draft, conflict, publication, restoration, uploads and inbox', async t=>{
  const dir=await mkdtemp(join(tmpdir(),'cham-'));
  const config=settings({PORT:'4387',DATA_DIR:dir});
  const {app,store}=await build(config);
  const server=app.listen(config.port,config.host);
  await once(server,'listening');
  t.after(async()=>{server.close();await once(server,'close');store.close();await rm(dir,{recursive:true,force:true});});
  let cookie='';
  async function api(url,body,auth=true,method=body?'POST':'GET'){
    const form=body instanceof FormData;
    return fetch(config.origin+url,{method,headers:{...(auth?{cookie}:{}),Origin:config.origin,'X-Cham':'1',
      ...(!form && body?{'Content-Type':'application/json'}:{})},body:form?body:JSON.stringify(body)});
  }
  const read = async (url,body) => {
    const res=await api(url,body);
    const json=await res.json();
    assert.equal(res.ok,true,JSON.stringify(json.error));
    return json;
  };
  const session=await read('/api/session');
  assert.equal(session.authenticated,false);
  assert.equal(session.setup,true);
  assert.equal((await api('/api/admin/content')).status,401);
  assert.equal((await api('/api/admin/connections')).status,401);
  assert.equal((await api('/api/admin/metrics')).status,401);
  assert.equal((await api('/api/admin/grants')).status,401);
  assert.equal((await api('/.env')).status,404);
  assert.equal((await api('/server/config.mjs')).status,404);
  assert.equal((await api('/api/login',{password:'abc',create:true})).status,422);
  const login=await api('/api/login',{password:'local-test-only-12',create:true});
  assert.equal(login.status,200);
  assert.match(login.headers.get('set-cookie'),/HttpOnly/);
  assert.match(login.headers.get('set-cookie'),/SameSite=Strict/i);
  cookie=login.headers.get('set-cookie').split(';')[0];
  assert.equal((await read('/api/session')).setup,false);
  const metrics=await read('/api/admin/metrics');
  assert.equal(metrics.rev,1);
  assert.equal(metrics.assets,Object.keys(assets).length);
  assert.equal(metrics.media,0);
  assert.equal(metrics.revisions,1);
  const state=await read('/api/admin/connections');
  assert.deepEqual(Object.keys(state).sort(),['http','oauth','rev','stdio','storage']);
  assert.equal(state.storage,'sqlite');
  assert.equal(state.http,false);
  assert.ok(state.stdio.endsWith('/server/stdio.mjs'));
  assert.equal((await api('/api/admin/content')).headers.get('cache-control'),'no-store');
  assert.equal((await fetch(config.origin+'/api/admin/content',{method:'POST',headers:{cookie}})).status,403);
  const path='/api/admin/content';
  const {data,rev}=await read(path);
  assert.deepEqual(data,seed);
  const form=new FormData();
  const jpg=await readFile('assets/images/book-bup-sen-xanh.jpg');
  form.set('file',new Blob([jpg]),'book.jpg');
  const img=await read('/api/admin/images',form);
  assert.equal((await api(img.url,undefined,false)).status,404);
  assert.equal((await api(img.url)).headers.get('content-type'),'image/webp');
  const sound=await readFile('assets/audio/thuyet-minh-logo.wav');
  form.set('file',new Blob([jpg]),'fake.mp3');
  assert.equal((await api('/api/admin/audio',form)).status,422);
  assert.equal((await api('/api/admin/model',form)).status,422);
  form.set('file',new Blob([sound]),'Lời đọc.wav');
  const audio=await read('/api/admin/audio',form);
  assert.equal(audio.name,'Lời đọc.wav');
  assert.equal((await api(audio.url,undefined,false)).status,404);
  assert.equal((await api(audio.url)).headers.get('content-type'),'audio/wav');
  form.set('file',new Blob([triangle()]),'Model.glb');
  const model=await read('/api/admin/model',form);
  assert.equal((await api(model.url,undefined,false)).status,404);
  assert.equal((await api(model.url)).headers.get('content-type'),'model/gltf-binary');
  assert.equal((await read('/api/admin/images')).some(x=>x.url===model.url||x.url===audio.url),false);
  data.brand.logoStory.audioSrc=img.url;
  assert.equal((await api(path,{action:'save',rev,data})).status,422);
  data.brand.logoStory.audioSrc=audio.url;
  data.site.modelMeta.nharong.modelSrc=model.url;
  data.loiBac.bands[1].books.push({...data.loiBac.bands[1].books[0],title:'Sách thử',id:'test',imgSrc:img.url});
  const draft=await read(path,{action:'save',rev,data});
  assert.equal((await read('/api/published')).data.loiBac.bands[1].books.length,4);
  assert.equal((await api(path,{action:'save',rev,data})).status,409);
  await read(path,{action:'publish',rev:draft.rev});
  assert.equal((await read('/api/published')).data.loiBac.bands[1].books.length,5);
  assert.equal((await api(img.url,undefined,false)).status,200);
  assert.equal((await api(model.url,undefined,false)).status,200);
  const stream=await fetch(config.origin+audio.url,{headers:{Range:'bytes=8-11'}});
  assert.equal(stream.status,206);
  assert.equal(await stream.text(),'WAVE');
  await read(path,{action:'restore',rev:3,target:1});
  assert.equal((await read('/api/published')).rev,3);
  await read(path,{action:'publish',rev:4});
  assert.deepEqual((await read('/api/published')).data,seed);
  const submission=new FormData();
  for(const [k,v] of Object.entries({kind:'work',requestId:crypto.randomUUID(),title:'FORM TEST',type:'Văn',section:'Lời Bác',name:'Kiểm thử',school:'THPT',email:'test@example.org',content:'Bài viết thử',consent:'true'}))submission.set(k,v);
  submission.set('file',new Blob(['Not an image']),'broken.jpg');
  assert.equal((await api('/api/submissions',submission,false)).status,422);
  submission.set('file',new Blob([jpg]),'book.jpg');
  const submitted=await read('/api/submissions',submission);
  assert.equal((await read('/api/submissions',submission)).ref,submitted.ref);
  const inbox=await read('/api/admin/inbox');
  assert.equal(inbox.length,1);
  assert.equal(inbox[0].payload.email,'test@example.org');
  const fileURL='/api/admin/inbox/'+inbox[0].id+'/file';
  assert.equal((await api(fileURL,undefined,false)).status,401);
  assert.deepEqual(Buffer.from(await (await api(fileURL)).arrayBuffer()),jpg);
  assert.equal((await (await api('/js/data.js')).text()).includes('test@example.org'),false);
  await read('/api/logout',{});
  assert.equal((await api(path)).status,401);
});
