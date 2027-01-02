import multer from 'multer';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { root } from './config.mjs';
import { problem } from './storage.mjs';
import { throttle } from './auth.mjs';
import { putAsset } from './recordings.mjs';

const file = mb => multer({ defParamCharset:'utf8', storage:multer.memoryStorage(), limits:{files:1, fields:16, fileSize:mb*1024*1024, fieldSize:300000} }).single('file');
const details = z.object({
  kind:z.enum(['reflection','work']), requestId:z.uuid(),
  name:z.string().trim().max(150).default(''), school:z.string().trim().max(200).default(''),
  content:z.string().trim().min(1).max(70000), website:z.literal('').optional()
});
const work = details.extend({
  name:z.string().trim().min(1).max(150), school:z.string().trim().min(1).max(200),
  title:z.string().trim().min(1).max(350), type:z.string().trim().min(1).max(120),
  section:z.string().trim().min(1).max(120), email:z.email().max(254),
  source:z.string().trim().max(3000).default(''), consent:z.literal('true')
}).refine(d=>!d.type.includes('AI') || d.source.length>0, {path:['source']});

export const uuid = value => {
  if (!z.uuid().safeParse(value).success) throw problem(400,'Mã không hợp lệ.');
  return value;
};
async function imageMeta(buffer) {
  try {
    const image = sharp(buffer, {limitInputPixels:35000000, failOn:'error'});
    const meta = await image.metadata();
    if (['jpeg','png','webp'].includes(meta.format)) return image;
  } catch { /* The editor gets a localized error below. */ }
  throw problem(422,'Ảnh không hợp lệ. Chọn JPG, PNG hoặc WebP tối đa 35 triệu điểm ảnh.', 'file');
}
export async function putImage(store, buffer, name) {
  if (!buffer?.length || buffer.length > 10*1024*1024) throw problem(413,'Chọn ảnh tối đa 10 MB.');
  const image = await imageMeta(buffer);
  const bytes = await image.rotate().resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true}).webp({quality:88}).toBuffer()
    .catch(()=>{throw problem(422,'Không đọc được ảnh này. Vui lòng thử ảnh khác.');});
  const row = {id:randomUUID(), name:String(name).slice(0,160), created:new Date().toISOString()};
  await store.upload(row, bytes);
  return {...row,url:'/media/'+row.id};
}
async function attachment({buffer, originalname}) {
  const ext = extname(originalname).toLowerCase();
  let valid = false;
  if (['.jpg','.jpeg','.png'].includes(ext)) {
    const img = await imageMeta(buffer);
    const {format} = await img.metadata();
    valid = format === (ext === '.png' ? 'png' : 'jpeg');
  }
  if (ext === '.pdf') valid = buffer.toString('ascii',0,5) === '%PDF-';
  if (ext === '.mp3') valid = buffer.toString('ascii',0,3) === 'ID3' || (buffer[0] === 255 && (buffer[1]&224)===224);
  if (ext === '.mp4') valid = buffer.toString('ascii',4,8) === 'ftyp';
  if (!valid) throw problem(422,'Tệp không hợp lệ. Chọn ảnh JPG, PNG, tài liệu PDF, MP3 hoặc MP4.', 'file');
  return {name:originalname.replace(/[\\/\x00-\x1f]/g,'').slice(-180), size:buffer.length, ext};
}

export async function library(store,kind='image') {
  const rows=(await store.files()).filter(r=>(r.mime||'image/webp').startsWith(kind+'/')).map(row=>({...row,url:'/media/'+row.id}));
  if(kind==='model')return rows;
  if(kind==='audio')return [...rows,{name:'Thuyết minh logo gốc.wav',url:'assets/audio/thuyet-minh-logo.wav'}];
  const names = await readdir(join(root,'assets','images'));
  return [...rows,
    ...names.filter(n=>/\.(?:jpeg|jpg|png|webp)$/i.test(n)).map(name=>({name,url:'assets/images/'+name}))];
}

export async function submit(editor,body,file) {
    const isWork = body?.kind === 'work';
    const result = (isWork ? work : details).safeParse(body);
    if (!result.success) throw problem(422,'Vui lòng kiểm tra lại thông tin gửi bài.',result.error.issues[0].path[0]);
    const {requestId, website, ...payload} = result.data;
    if (!isWork && (payload.content.length > 500 || file)) throw problem(422,'Cảm nhận tối đa 500 ký tự và không kèm tệp.', 'content');
    const site = (await editor.publicView()).data.site;
    if (site.connect.sections.find(s=>s.id === (isWork ? 'kn-gui-bai':'kn-cam-nhan'))?.hidden) throw problem(403,'Mục này đã tạm đóng.');
    if (file) payload.file = await attachment(file);
    const saved = await editor.store.receive({id:randomUUID(), request_id:requestId, state:'pending',
      created:new Date().toISOString(), payload}, file?.buffer);
    return {ref:'CHAM-'+saved.created.slice(0,4)+'-'+saved.id.slice(0,8).toUpperCase()};
}

export function fileRoutes(app, editor, signedIn) {
  const {store} = editor;
  app.post('/api/submissions',throttle(12,10*60*1000),file(20),async(req,res)=>{
    res.status(201).json(await submit(editor,req.body,req.file));
  });
  app.get('/api/admin/inbox',async(req,res)=>res.json(await store.inbox()));
  app.patch('/api/admin/inbox/:id',async(req,res)=>{
    const state = req.body?.state;
    if (!['pending','reviewed','archived'].includes(state)) throw problem(422,'Trạng thái không hợp lệ.');
    if (!await store.mark(uuid(req.params.id),state)) throw problem(404,'Không tìm thấy bài.');
    res.json({state});
  });
  app.delete('/api/admin/inbox/:id',async(req,res)=>{
    if (!await store.remove(uuid(req.params.id))) throw problem(404,'Không tìm thấy bài.');
    res.json({removed:true});
  });
  app.get('/api/admin/inbox/:id/file',async(req,res)=>{
    const id = uuid(req.params.id);
    const info = (await store.inbox()).find(r=>r.id===id)?.payload.file;
    if (!info) throw problem(404,'Không có tệp.');
    const bytes = await store.attachment(id);
    res.attachment('CHAM-'+id.slice(0,8)+info.ext).type('application/octet-stream').send(Buffer.from(bytes));
  });
  app.get('/api/admin/images',async(req,res)=>res.json(await library(store)));
  app.post('/api/admin/images',file(10),async(req,res)=>{
    res.status(201).json(await putImage(store,req.file?.buffer,req.file?.originalname));
  });
  for(const kind of ['audio','model']) {
    const path='/api/admin/'+kind;
    app.get(path,async(req,res)=>res.json(await library(store,kind)));
    app.post(path,file(20),async(req,res)=>res.status(201).json(await putAsset(store,kind,req.file?.buffer,req.file?.originalname)));
  }
  app.get('/media/:id', async(req,res)=>{
    const id = uuid(req.params.id);
    const live = await editor.publicView();
    const visible = JSON.stringify(live.data).includes('"/media/'+id+'"');
    if (!visible && !signedIn(req)) throw problem(404,'Không có tệp.');
    const file=await store.file(id);
    if(!file)throw problem(404,'Không có tệp.');
    const bytes=Buffer.from(file.bytes), size=bytes.length;
    res.set({'Cache-Control':visible?'public, max-age=300':'private, no-store','Accept-Ranges':'bytes'}).type(file.mime);
    const ranges=req.range(size);
    if(ranges===-1)return res.status(416).set('Content-Range','bytes */'+size).end();
    if(ranges?.type==='bytes' && ranges.length===1) {
      const {start,end}=ranges[0];
      return res.status(206).set('Content-Range','bytes '+start+'-'+end+'/'+size).send(bytes.subarray(start,end+1));
    }
    res.send(bytes);
  });
}
