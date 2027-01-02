import {readFile,writeFile,rename,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';

export async function checkProject(input,key,request=fetch) {
  const url=input.trim().replace(/\/$/,'');
  if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url))throw Error('Dùng Project URL dạng https://<mã dự án>.supabase.co');
  if(!/^sb_secret_[\w-]{16,}$/.test(key))throw Error('Dùng khóa máy chủ bắt đầu bằng sb_secret_ trong API Keys.');
  async function get(path,label){
    let res;
    try{res=await request(url+path,{headers:{apikey:key},redirect:'error',signal:AbortSignal.timeout(12000)});}
    catch{throw Error('Không kết nối được Supabase. Kiểm tra mạng và Project URL.');}
    if([401,403].includes(res.status))throw Error('Khóa bị từ chối. Kiểm tra đúng dự án và quyền truy cập.');
    if(!res.ok)throw Error('Chưa đọc được '+label+'. Hãy chạy mã SQL của CHẠM trong đúng dự án.');
    return res.json().catch(()=>{throw Error('Phản hồi từ Supabase không hợp lệ.');});
  }
  const rows=await get('/rest/v1/cham_revisions?select=rev&order=rev.desc&limit=1','lịch sử nội dung');
  for(const [name,fields] of [['media','id,mime'],['inbox','id,state']]){
    const items=await get('/rest/v1/cham_'+name+'?select='+fields+'&limit=0','bảng cham_'+name);
    if(!Array.isArray(items))throw Error('Cần kiểm tra lại các bảng CHẠM.');
  }
  const bucket=await get('/storage/v1/bucket/cham-private','kho cham-private');
  if(bucket.id!=='cham-private'||bucket.public!==false)throw Error('Cần kho cham-private ở chế độ riêng tư.');
  if(!Array.isArray(rows)||rows.length&&!Number.isInteger(rows[0].rev))throw Error('Cần kiểm tra lại bảng phiên bản.');
  return {url,rev:rows[0]?.rev||0};
}

export async function saveSettings(path,values) {
  let raw=await readFile(path,'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e;});
  for(const [key,value] of Object.entries(values)){
    if(!['STORAGE','SUPABASE_URL','SUPABASE_SECRET_KEY'].includes(key)||/[\r\n]/.test(value))throw Error('Cấu hình không hợp lệ.');
    const line=new RegExp('^[ \\t]*(?:export[ \\t]+)?'+key+'[ \\t]*=[^\\r\\n]*','gm');
    const replacement=key+'='+value;
    if(raw.match(line)?.length>1)throw Error('Kiểm tra biến lặp lại trong .env trước khi lưu.');
    raw=raw.match(line)?raw.replace(line,()=>replacement):raw.trimEnd()+'\n'+replacement+'\n';
  }
  const temp=path+'.'+randomUUID();
  try {
    await writeFile(temp,raw,{mode:0o600,flag:'wx'});
    await rename(temp,path);
  } finally {await unlink(temp).catch(()=>{});}
}
