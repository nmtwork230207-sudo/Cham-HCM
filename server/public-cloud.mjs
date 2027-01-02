import {activeAdmin,webConfig} from './web-admin.mjs';
import {storage,problem} from './storage.mjs';
import {editorial,seed} from './content.mjs';
import {submit,uuid} from './files.mjs';
import catalog from '../js/catalog.js';

const privateHeaders={'cache-control':'private, no-store'};
const common={'cache-control':'no-store','x-content-type-options':'nosniff'};
const rates=new Map();
function limit(req) {
  const client=req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-real-ip')||'local';
  const now=Date.now();
  for(const [id,entry] of rates)if(entry.end<=now)rates.delete(id);
  const entry=rates.get(client)||{end:now+600000,count:0};
  if(++entry.count>12)throw problem(429,'Bạn gửi quá nhanh. Vui lòng thử lại sau.');
  rates.set(client,entry);
}

function published(live,kind,backend) {
  const headers={...common,'x-cham-storage':backend};
  if(kind==='published')return Response.json(live,{headers});
  const data=JSON.stringify(live.data).replaceAll('<','\\u003c');
  return new Response('window.CHAM_UPLOAD_MB=4;window.CHAM_REV='+live.rev+';window.CHAM_DATA='+data+';', {
    headers:{...headers,'content-type':'application/javascript; charset=utf-8'}
  });
}

async function media(req,live,config,env) {
  const u=new URL(req.url);
  const id=uuid(u.pathname.startsWith('/media/')?u.pathname.slice(7):u.searchParams.get('id'));
  const path='/media/'+id;
  const visible=JSON.stringify(live.data).includes(JSON.stringify(path));
  if(!visible&&(!req.headers.get('cookie')||!await activeAdmin(req.headers.get('cookie'),webConfig(env))))throw problem(404,'Không có tệp.');
  const headers={apikey:config.key};
  const range=req.headers.get('range');
  if(range&&/^bytes=\d*-\d*$/.test(range))headers.Range=range;
  const res=await fetch(config.url+'/storage/v1/object/authenticated/cham-private/media/'+id,
    {headers,redirect:'error',signal:AbortSignal.timeout(30000)});
  if(![200,206,416].includes(res.status))throw problem(404,'Không có tệp.');
  const out=new Headers({'cache-control':visible?'public, max-age=300':'private, no-store','x-content-type-options':'nosniff','accept-ranges':'bytes'});
  for(const h of ['content-range','content-type'])if(res.headers.has(h))out.set(h,res.headers.get(h));
  return new Response(res.status===416?null:res.body,{status:res.status,headers:out});
}

async function receive(req,editor,env){
  if(req.headers.get('origin')!==env.PUBLIC_URL||req.headers.get('x-cham')!=='1')throw problem(403,'Vui lòng mở trang CHẠM để gửi bài.');
  limit(req);
  if(Number(req.headers.get('content-length'))>4450000)throw problem(413,'Tệp quá lớn. Hãy gửi qua liên kết.');
  const parts=await req.formData().catch(()=>{throw problem(422,'Kiểm tra lại dữ liệu gửi bài.');});
  const body=Object.fromEntries(parts);
  const blob=body.file;
  delete body.file;
  if(blob&&(!(blob instanceof Blob)||blob.size>4*1024*1024))throw problem(413,'Tệp tối đa 4 MB.');
  const file=blob?{originalname:blob.name,buffer:Buffer.from(await blob.arrayBuffer())}:null;
  return Response.json(await submit(editor,body,file),{status:201,headers:privateHeaders});
}

export async function cloudRequest(req,kind,env=process.env){
  try{
    if(env.VERCEL_ENV!=='production'){
      if(['published','content'].includes(kind))return published({rev:0,data:catalog.published(seed)},kind,'preview');
      throw problem(403,'Bản xem trước không cho phép gửi bài hoặc đọc tệp riêng.');
    }
    if(env.STORAGE!=='supabase'||!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(env.SUPABASE_URL)||
      !env.SUPABASE_SECRET_KEY?.startsWith('sb_secret_'))throw Error();
    const config={storage:'supabase',url:env.SUPABASE_URL,key:env.SUPABASE_SECRET_KEY};
    const store=await storage(config);
    const editor=editorial(store);
    if(kind==='submissions')return await receive(req,editor,env);
    const live=await editor.publicView();
    if(kind==='media')return await media(req,live,config,env);
    return published(live,kind,'supabase');
  }catch(e){
    return Response.json({error:e.expose?e.message:'Máy chủ chưa thể xử lý yêu cầu.',field:e.expose?e.field:undefined},
      {status:e.expose?e.status:503,headers:privateHeaders});
  }
}
