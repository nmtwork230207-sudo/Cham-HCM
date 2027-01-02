import {problem} from './storage.mjs';

export const validID=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
export const permission=d=>d?.until>Date.now()&&(d.publishedOnly===true?'published':d.approved===true?'manage':false);
export const grantTTL=30*86400000;

// Separate, private objects. Never included in the media library or the website.
export function grantStore({url,key}) {
  const base=url+'/storage/v1/object/';
  const prefix='cham-private/oauth-v1/';
  async function call(path,body,method=body?'POST':'GET') {
    const res=await fetch(base+path,{
      headers:{apikey:key,'Content-Type':'application/json','Cache-Control':'no-store'},
      method,body:body?JSON.stringify(body):undefined,
      redirect:'error',cache:'no-store',signal:AbortSignal.timeout(9000)
    });
    const result=await res.json().catch(()=>null);
    if(!res.ok) {
      if(!body&&(res.status===404||result?.statusCode==='404'||result?.error==='not_found'))return null;
      if(body&&(res.status===409||result?.statusCode==='409'))throw problem(409,'Yêu cầu đã được xử lý.');
      throw problem(502,'Không đọc được trạng thái cấp quyền.');
    }
    if(!result)throw problem(502,'Không có trạng thái cấp quyền.');
    return result;
  }
  function path(type,id){
    if(!validID(id)||!['request','decision','revoked','used'].includes(type))throw problem(400,'Mã không hợp lệ.');
    return prefix+type+'/'+id+'.json';
  }
  return {
    read:(type,id)=>call('authenticated/'+path(type,id)+'?v='+Date.now()),
    create:(type,id,data)=>call(path(type,id),data),
    async changeRole(id,mode){
      if(!['published','manage'].includes(mode))throw problem(400,'Quyền không hợp lệ.');
      const [current,used,revoked]=await Promise.all(['decision','used','revoked'].map(k=>this.read(k,id)));
      const before=permission(current);
      if(!before||!used||revoked)throw problem(409,'Kết nối chưa hoàn tất, đã hết hạn hoặc đã thu hồi.');
      if(before===mode)return {mode,until:current.until};
      // The OAuth scope remains cham:connect. Never extend the original
      // expiry or change a revocation, even if it arrives during the update.
      const next={created:current.created,until:current.until,previousRole:before,changed:Date.now(),
        ...(mode==='manage'?{approved:true}:{publishedOnly:true})};
      await call(path('decision',id),next,'PUT');
      const [saved,blocked]=await Promise.all([this.read('decision',id),this.read('revoked',id)]);
      if(blocked||permission(saved)!==mode||saved.until!==current.until)throw problem(409,'Chưa xác nhận được thay đổi. Hãy làm mới.');
      return {mode,until:saved.until};
    },
    async list() {
      const results=[];
      for(let offset=0;;offset+=100){
        const rows=await call('list/cham-private',{prefix:'oauth-v1/decision/',limit:100,offset,sortBy:{column:'created_at',order:'desc'}});
        for(const row of rows){
          if(Date.parse(row.created_at)+grantTTL+60000<Date.now())return results;
          if(!/^[a-f0-9]{32}\.json$/.test(row.name))continue;
          const id=row.name.slice(0,-5);
          const d=await this.read('decision',id);
          const mode=permission(d);
          if(mode&&!await this.read('revoked',id))results.push({id,mode,created:d.created,until:d.until});
        }
        if(rows.length<100)break;
      }
      return results;
    }
  };
}

export function adminGrants(app,config) {
  if((!config.local&&!config.web)||config.storage!=='supabase')return;
  const db=grantStore(config);
  app.get('/api/admin/grants',async(req,res)=>res.json(await db.list()));
  app.post('/api/admin/grants',async(req,res)=>{
    const {id,action}=req.body||{};
    if(!validID(id))throw problem(400,'Nhập đúng mã hiển thị ở trang kết nối ChatGPT.');
    if(action==='changeRole'){
      if(req.body.confirm!==true)throw problem(400,'Vui lòng xác nhận quyền mới.');
      return res.json(await db.changeRole(id,req.body.mode));
    }
    if(action==='revoke'){
      if(!await db.read('decision',id))throw problem(404,'Không có quyền kết nối này.');
      await db.create('revoked',id,{at:Date.now()});
      return res.json({revoked:true});
    }
    const [request,decision,revoked]=await Promise.all(['request','decision','revoked'].map(type=>db.read(type,id)));
    if(!request||request.expires<Date.now())throw problem(410,'Mã đã hết hạn hoặc không đúng.');
    if(decision||revoked)throw problem(409,'Mã này đã được xử lý.');
    if(action==='check')return res.json({id,expires:request.expires,redirect:request.redirect});
    if(!['read','allow','deny'].includes(action))throw problem(400,'Thao tác không hợp lệ.');
    await db.create('decision',id,{...(action==='read'?{publishedOnly:true}:{approved:action==='allow'}),created:Date.now(),until:Date.now()+grantTTL});
    res.json({approved:action!=='deny'});
  });
}
