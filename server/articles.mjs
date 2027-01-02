import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {problem,conflict} from './storage.mjs';

const areas={
  'Không gian trường em':'khongGianTruongEm',
  'Lời Bác sáng đời ta':'loiBac',
  'Tự hào Thành phố Bác':'tuHaoTphcm'
};
const sections={'Sáng tác':'creative','Sưu tầm':'collection'};
const normalize=s=>s.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').replace(/\s+/g,' ');
const title=z.string().trim().min(1).max(240);
const body=z.string().trim().min(1).max(70000).describe('Nội dung bài viết. Ngăn các đoạn bằng một dòng trống.');
const short=z.string().trim().max(500);
const author=z.string().trim().max(150);
function articles(data){
  return Object.entries(areas).flatMap(([area,key])=>data[key].bands.flatMap(band=>
    ['creative','collection'].includes(band.type)?band.items.map(item=>({area,band,item})):[]));
}
const describe=({area,band,item})=>({
  tenBai:item.title,chuyenMuc:area+' → '+band.navLabel,an:band.hidden,
  tacGia:item.author,tomTat:item.desc,maBai:item.id,
  xemTrongQuanTri:'/admin/#bai/'+item.id
});

export function articleTools(tool,editor){
  const {store}=editor;
  async function save(head,article,label){
    const row=await editor.write({action:'save',rev:head.rev,data:head.data,label:label+' · '+article.item.title},'ChatGPT / MCP');
    return {thongBao:'Đã lưu nháp. Chưa đăng lên web.',...describe(article),phienBan:row.rev};
  }
  tool('cham_tim_bai','Tìm bài sáng tác hoặc sưu tầm theo tên, tác giả hoặc từ khóa, kể cả không dấu. Bỏ trống để liệt kê. Tự lấy mã bài và phiên bản khi sửa, đừng hỏi người dùng.',{
    tuKhoa:z.string().trim().max(240).default(''),dangTrenWeb:z.boolean().default(false)
  },async({tuKhoa,dangTrenWeb})=>{
    const head=dangTrenWeb?await editor.publicView():await store.latest(false);
    const term=normalize(tuKhoa);
    const matches=articles(head.data).filter(({area,item})=>normalize([item.title,item.author,area,item.desc,item.body].join(' ')).includes(term));
    return {phienBan:head.rev,tong:matches.length,baiViet:matches.slice(0,30).map(describe),
      ...(matches.length===1?{noiDung:matches[0].item.body}:{})};
  },true);
  tool('cham_viet_nhap','Viết bài mới và lưu nháp trên CHẠM. Ưu tiên khi được nhờ viết, thêm bài, soạn thử hoặc lưu nháp. Không đăng. Mặc định chọn Không gian trường em → Sáng tác. Bỏ trống tác giả nếu chưa biết.',{
    tenBai:title,noiDung:body,tomTat:short.optional(),tacGia:author.optional(),
    khu:z.enum(Object.keys(areas)).default('Không gian trường em'),
    muc:z.enum(Object.keys(sections)).default('Sáng tác')
  },async({tenBai,noiDung,tomTat,tacGia,khu,muc})=>{
    const head=await store.latest(false);
    const band=head.data[areas[khu]].bands.find(b=>b.type===sections[muc]);
    if(!band||band.hidden)throw problem(422,'Mục này đang ẩn. Hãy chọn một mục khác.');
    const existing=band.items.find(item=>normalize(item.title)===normalize(tenBai));
    if(existing){
      if(existing.body!==noiDung)throw problem(409,'Đã có bài cùng tên. Hãy chọn tên khác hoặc tìm bài cũ để sửa.');
      return {thongBao:'Đã có bài cùng tên và nội dung. Không tạo thêm bản trùng.',...describe({area:khu,band,item:existing}),phienBan:head.rev};
    }
    const item={id:'bai-'+randomUUID(),title:tenBai,body:noiDung,desc:tomTat??'',author:tacGia??'',
      tag:'Bài viết',date:new Date().toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}),
      imgSrc:'',url:'',embedUrl:'',audioSrc:''};
    band.items.push(item);
    return save(head,{area:khu,band,item},'Viết nháp');
  });
  tool('cham_sua_nhap','Sửa một bài và lưu nháp. Tìm bài trước, chỉ gửi phần cần đổi. Nếu trùng tên, hỏi người dùng muốn sửa bài nào. Không đăng lên web.',{
    maBai:z.string().min(1),phienBan:z.number().int().positive(),tenBai:title.optional(),noiDung:body.optional(),
    tomTat:short.optional(),tacGia:author.optional()
  },async({maBai,phienBan,tenBai,noiDung,tomTat,tacGia})=>{
    const head=await store.latest(false);
    if(head.rev!==phienBan)throw conflict();
    const matches=articles(head.data).filter(({item})=>item.id===maBai);
    if(matches.length!==1)throw problem(409,'Không xác định được bài. Hãy tìm lại theo tiêu đề.');
    const article=matches[0],item=article.item;
    if(tenBai&&article.band.items.some(b=>b!==item&&normalize(b.title)===normalize(tenBai)))throw problem(409,'Đã có bài cùng tên trong mục này.');
    const changes={title:tenBai,body:noiDung,desc:tomTat,author:tacGia};
    let changed=false;
    for(const [key,value] of Object.entries(changes)){
      if(value!==undefined&&value!==item[key]){item[key]=value;changed=true;}
    }
    if(!changed)throw problem(422,'Bài viết chưa có thay đổi.');
    return save(head,article,'Sửa nháp');
  });
}
