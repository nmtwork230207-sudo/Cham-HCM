import {mkdir,cp,readFile,writeFile,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';

import assets from '../server/assets.json' with {type:'json'};
import {transfer} from './static-assets.mjs';

const out=resolve('dist');
await mkdir(join(out,'js'),{recursive:true});
const preview=process.env.VERCEL_ENV!=='production';
if(!preview&&(!process.env.SUPABASE_URL||!process.env.SUPABASE_SECRET_KEY||process.env.STORAGE!=='supabase'||!process.env.PUBLIC_URL||(!process.env.CHAM_OAUTH_KEY&&!process.env.MCP_ISSUER)))throw Error('Missing production storage or site URL');
const config=preview?null:{url:process.env.SUPABASE_URL.replace(/\/$/,''),key:process.env.SUPABASE_SECRET_KEY};
const {verified,bytes}=await transfer(assets,{config,out});
console.log('Verified assets',preview?'local':'Supabase Storage',verified,bytes);
if(!preview){
  await mkdir(join(out,'admin'),{recursive:true});
  for(const file of await readdir('admin')){
    if(/^[\w-]+\.(js|css|html)$/.test(file))await cp(join('admin',file),join(out,'admin',file));
  }
}
await cp('css',join(out,'css'),{recursive:true});
for(const file of await readdir('js')){
  if(!file.endsWith('.js')||file==='data.js')continue;
  await cp(join('js',file),join(out,'js',file));
}
const html=await readFile('index.html','utf8');
await writeFile(join(out,'index.html'),html);
if((await readdir(join(out,'js'))).includes('data.js'))throw Error('Start with a clean dist directory');
console.log(preview?'Preview uses bundled example data':'Production uses live Supabase content');
