import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { join } from 'node:path';
import { root } from './config.mjs';
import { problem, conflict } from './storage.mjs';
import catalog from '../js/catalog.js';

const scope = {window:{}};
for (const js of ['data','site']) {
  // Only checked-in templates are evaluated. All edited content is inert JSON.
  runInNewContext(readFileSync(join(root, 'js', js + '.js'), 'utf8'), scope);
}
export const seed = catalog.enrich(structuredClone(scope.window.CHAM_DATA), scope.window.CHAM_SITE);
export const routes = ['home', ...Object.values(catalog.sections),'ban-do-diem-cham','ket-noi'];
const idPattern = /^[a-zA-Z0-9][\w-]{0,100}$/;
const exact = new Set(['links','footerLinks','credits','actions','backgrounds','columns','options','bands','sections','exploreCards']);
function https(src) {
  try {
    const link = new URL(src);
    return link.protocol === 'https:' && !link.username && !link.password && !/[\s"'<>\\]/.test(src);
  } catch { return false; }
}
function check(value, sample, path, key, publishing) {
  function fail(message) { throw problem(422, message || 'Dữ liệu chưa đúng cấu trúc.', path); }
  if (Array.isArray(sample)) {
    if (!Array.isArray(value) || value.length > 1500 || (exact.has(key) && value.length !== sample.length)) fail();
    const ids = new Set();
    for (const [i,row] of value.entries()) {
      if (row?.id) {
        if (ids.has(row.id)) fail('Các mục trong cùng danh sách phải có mã riêng.');
        ids.add(row.id);
      }
      const matched = row?.id && sample.find(s => s?.id === row.id);
      if (['bands','sections','exploreCards'].includes(key) && !matched) fail();
      if (key === 'bands' && row.type !== matched.type) fail();
      const template = matched || sample[0] || '';
      check(row, template, path+'.'+i, key === 'backgrounds' ? 'imgSrc' : '', publishing);
    }
    if (key === 'models' && (!value.length || new Set(value).size !== value.length)) fail('Kiểm tra lại danh sách mô hình.');
    return;
  }
  if (sample && typeof sample === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail();
    if(key==='modelMeta') {
      if(Object.keys(value).length>100)fail('Thư viện hỗ trợ tối đa 100 mô hình.');
      sample={...sample};
      for(const id of Object.keys(value)) if(!Object.hasOwn(sample,id)) {
        if(!/^custom-[a-f0-9-]{36}$/.test(id)||!value[id]?.modelSrc)fail('Mô hình mới cần tệp GLB.');
        sample[id]=sample.nharong;
      }
    }
    for (const k of Object.keys(value)) if (!Object.hasOwn(sample,k)) fail('Trường nội dung không được hỗ trợ.');
    for (const [k,tmpl] of Object.entries(sample)) {
      check(value[k], tmpl, path ? path+'.'+k : k, k, publishing);
    }
    if (value.models && !value.models.includes(value.defaultModel)) fail('Chọn một mô hình mặc định trong danh sách.');
    if (value.options && (!(Number.isInteger(value.answer) && value.answer >= 0 && value.answer < value.options.length)
      || (publishing && value.options.some(s => !s.trim())))) fail('Cần đủ phương án và một đáp án đúng.');
    if (value.type === 'media' && publishing && !value.hidden) {
      for (const [i,item] of value.items.entries()) {
        const approved = seed[path.split('.')[0]].bands.find(b=>b.id===value.id).items.find(r=>r.id===item.id);
        if (!item.embedUrl && !item.audioSrc && !approved) throw problem(422, 'Cần liên kết phát hoặc bản thu trước khi đăng.', path+'.items.'+i+'.embedUrl');
      }
    }
    return;
  }
  if (typeof value !== typeof sample) fail();
  if (typeof sample === 'number') {
    if (!Number.isFinite(value) || Math.abs(value) > 10000) fail();
    const range = {columns:[2,5], interval:[3,30], poemSize:[90,150],rotationSpeed:[10,250],angle:[-180,180],tilt:[-18,38],magnify:[65,145],lighting:[30,200]}[key];
    if (range && (!Number.isInteger(value) || value < range[0] || value > range[1])) fail('Giá trị nằm ngoài giới hạn.');
    return;
  }
  if (typeof sample !== 'string') return;
  if (value.length > 100000 || value.includes('\0')) fail('Nội dung quá dài hoặc có ký tự lạ.');
  if (publishing && ['name','title','q','label','navLabel'].includes(key) && !value.trim()) fail('Vui lòng điền tên hoặc tiêu đề trước khi đăng.');
  if (key === 'id' && !idPattern.test(value)) fail();
  if (key === 'bandId' && !Object.hasOwn(catalog.labels,value)) fail('Dải liên kết không tồn tại.');
  if (key === 'cls' && !/^(?:span-2(?: tall)?|tall)?$/.test(value)) fail();
  if (['accent','color'].includes(key) && !/^#[\da-f]{6}$/i.test(value)) fail();
  if (key === 'modelSrc' && value && !/^\/media\/[a-f0-9-]{36}$/.test(value)) fail('Chọn tệp GLB từ thư viện.');
  if (key === 'hintHash' && value && !routes.includes(value.slice(1))) fail();
  if (key === 'hintHash' && value && !value.startsWith('#')) fail();
  if (['embedUrl','videoUrl'].includes(key) && value && !catalog.embed(value)) fail('Dán liên kết video hoặc iframe của YouTube, Drive, Vimeo, TikTok hoặc Spotify.');
  if (['url','wardSiteUrl'].includes(key) && value && !https(value)) fail('Đường dẫn cần bắt đầu bằng https://');
  if (['imgSrc','heroBg','logoSrc','introImage','audioSrc'].includes(key) && value && !https(value)
    && !(key==='audioSrc'?/^assets\/audio\/[\w.-]+$/:/^assets\/images\/[\w.-]+$/).test(value)
    && !/^\/media\/[a-f0-9-]{36}$/.test(value)) fail('Chọn tệp từ thư viện hoặc dán đường dẫn HTTPS.');
}
export function validate(data, publishing = false) {
  if (Buffer.byteLength(JSON.stringify(data) ?? '') > 6*1024*1024) throw problem(413, 'Vui lòng giảm dung lượng nội dung.');
  try {catalog.upgrade(data);} catch {throw problem(422,'Cấu trúc bản sao chưa đúng.');}
  check(data, seed, '', '', publishing);
  const exists=id=>Object.hasOwn(data.site.modelMeta,id);
  const areas=[data.site.home,data.site.map,...Object.keys(catalog.sections).flatMap(k=>data[k].bands)];
  if(areas.some(b=>b.models&&!b.models.every(exists))||data.touchpoints.some(t=>!exists(t.modelKey)))
    throw problem(422,'Có vị trí đang dùng mô hình không tồn tại.');
  return data;
}
export function editAt(data, path) {
  if (typeof path !== 'string') throw problem(422, 'Cần đường dẫn nội dung.');
  if (!path) return data;
  return path.split('.').reduce((o,k) => {
    if (o === null || typeof o !== 'object' || !Object.hasOwn(o,k) || k === 'length') throw problem(422, 'Không tìm thấy trường cần sửa.', path);
    return o[k];
  },data);
}
export function editorial(store) {
  let live;
  async function publicView() {
    const row = await store.latest(true);
    if (!live || live.rev !== row.rev) {
      live = {rev: row.rev, data:catalog.published(row.data)};
    }
    return live;
  }
  async function write({rev, action, data, label, target}, actor='Quản trị') {
    const head = await store.latest(false);
    if (!Number.isInteger(rev) || head.rev !== rev) throw conflict();
    if (!['save','publish','restore','discard'].includes(action)) throw problem(400,'Thao tác chưa hợp lệ.');
    if (action === 'restore') {
      if (!Number.isInteger(target) || target < 1) throw problem(400,'Cần chọn phiên bản.');
      const row = await store.byRev(target);
      if (!row) throw problem(404, 'Không tìm thấy phiên bản.');
      data = row.data;
      label = 'Khôi phục bản số ' + target;
    }
    if (action === 'discard') {
      data = (await store.latest(true)).data;
      label = 'Quay lại bản đang đăng';
    }
    if (action === 'publish') data = head.data;
    const published = action === 'publish' || action === 'discard';
    validate(data, published);
    if (JSON.stringify(data).includes('"/media/')) {
      const media=new Map((await store.files()).map(m=>['/media/'+m.id,m.mime||'image/webp']));
      function verify(obj,path='') {
        for(const [k,v] of Object.entries(obj)) {
          const field=path?path+'.'+k:k;
          if(v && typeof v==='object')verify(v,field);
          if(typeof v!=='string'||!v.startsWith('/media/'))continue;
          const type=k==='audioSrc'?'audio/':k==='modelSrc'?'model/':'image/';
          if((['imgSrc','heroBg','logoSrc','introImage','modelSrc','audioSrc'].includes(k)||path.endsWith('.backgrounds'))
            && !media.get(v)?.startsWith(type))throw problem(422,'Tệp không có trong thư viện hoặc sai định dạng.',field);
        }
      }
      verify(data);
    }
    const next = await store.add({rev: rev+1, published, data, actor, created:new Date().toISOString(),
      label: String(label || (published ? 'Đăng thay đổi' : 'Lưu bản nháp')).slice(0,180)});
    if (published) live = null;
    return next;
  }
  return {publicView, write, store};
}
