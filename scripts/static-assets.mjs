import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile,lstat} from 'node:fs/promises';
import {dirname,extname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {root,settings} from '../server/config.mjs';
import {checkProject} from '../server/connection-check.mjs';

const types={'.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.wav':'audio/wav',
  '.woff2':'font/woff2','.txt':'text/plain','.css':'text/css','.js':'application/javascript'};
const index=join(root,'server/assets.json');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
function checkPath(path){
  if(!/^assets\/(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)+$/.test(path)||!Object.hasOwn(types,extname(path)))
    throw Error('Tệp ngoài danh sách được phép: '+path);
}
async function local(path){
  const file=join(root,path);
  if(!(await lstat(file)).isFile())throw Error('Không phải tệp thường: '+path);
  const bytes=await readFile(file);
  return /\.(svg|js|css|txt)$/.test(path)?Buffer.from(bytes.toString('utf8').replaceAll('\r\n','\n')):bytes;
}
export async function inventory(){
  // Only versioned assets can be published. Never scan uploads or the working directory.
  const files=execFileSync('git',['ls-files','-z','--','assets/'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
  if(!files.length)throw Error('Không tìm thấy tài nguyên trong Git.');
  const manifest={};
  for(const path of files){
    checkPath(path);
    manifest[path]=hash(await local(path));
  }
  return manifest;
}
export async function transfer(manifest,{config,out,sync=false,request=fetch}={}){
  const entries=Object.entries(manifest);
  let uploaded=0,verified=0,bytes=0;
  if(!entries.length)throw Error('Danh sách tài nguyên trống.');
  if(config&&(!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(config.url)||!config.key?.startsWith('sb_secret_')))
    throw Error('Kiểm tra cấu hình Supabase.');
  const base=config?.url+'/storage/v1/object/';
  const next=entries.values();
  async function worker(){
    for(const [path,digest] of next){
      checkPath(path);
      if(!/^[a-f0-9]{64}$/.test(digest))throw Error('Mã kiểm tra không hợp lệ.');
      let content;
      if(config){
        const ext=extname(path);
        const object='cham-private/'+path.slice(0,-ext.length)+'-'+digest+ext;
        const call=(url,body)=>request(base+url,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(30000),
          headers:{apikey:config.key,...(body?{'Content-Type':types[ext]}:{})},body});
        const get=()=>call('authenticated/'+object);
        let res=await get();
        if(sync&&!res.ok){
          const reason=await res.json().catch(()=>null);
          if(res.status!==404&&!(res.status===400&&(reason?.statusCode==='404'||reason?.error==='not_found')))throw Error('Không kiểm tra được '+path+' ('+res.status+')');
          const original=await local(path);
          if(hash(original)!==digest)throw Error('Tệp đã thay đổi: '+path);
          const saved=await call(object,original);
          if(!saved.ok)throw Error('Không tải được '+path+' ('+saved.status+')');
          uploaded++;
          res=await get();
        }
        if(!res.ok)throw Error('Thiếu tài nguyên trên Supabase: '+path+' ('+res.status+')');
        content=Buffer.from(await res.arrayBuffer());
      }else content=await local(path);
      if(hash(content)!==digest)throw Error('Nội dung không khớp: '+path);
      if(out){
        const file=join(out,path);
        await mkdir(dirname(file),{recursive:true});
        await writeFile(file,content);
      }
      verified++;bytes+=content.length;
    }
  }
  await Promise.all(Array.from({length:6},worker));
  return {uploaded,verified,bytes};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const sync=process.argv.includes('--sync');
  const manifest=sync?await inventory():JSON.parse(await readFile(index,'utf8'));
  const config=settings();
  if(config.storage!=='supabase')throw Error('Cần kết nối Supabase của CHẠM.');
  await checkProject(config.url,config.key);
  const result=await transfer(manifest,{config,sync});
  if(sync)await writeFile(index,JSON.stringify(manifest,null,2)+'\n');
  console.log('Supabase Storage · cham-private/assets',result);
}
