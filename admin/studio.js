import {get, sections} from './structure.js';
import {fieldsFor, button, esc} from './fields.js';

function destinations(doc) {
  const positions=[['site.home','Trang chủ'],['site.map','Bản đồ điểm chạm']];
  for(const key of Object.keys(Cham.sections))doc[key].bands.forEach((b,i)=>{
    if(b.models)positions.push([key+'.bands.'+i,sections[key][0]+(b.hidden?' (đang ẩn)':'')]);
  });
  return positions;
}
export function studio(doc,id,fileNames) {
  const base='site.modelMeta.'+id, model=get(doc,base);
  const field=k=>fieldsFor(doc,base+'.'+k);
  const source='data-path="'+base+'.modelSrc"';
  const original=Cham.modelKeys.includes(id);
  return `<div class="model-tools">
    ${button('models','plus','Thêm mô hình','data-path="new"','primary')}
    ${button('models','folder-open','Thay tệp GLB',source,'outlined')}
    </div>
    <div class="model-caption">${model.modelSrc?esc(fileNames.get(model.modelSrc)||'Đang dùng tệp GLB tải lên'):'Mô hình gốc của CHẠM'}
      ${original&&model.modelSrc?button('restore-model','rotate-ccw','Dùng bản gốc',source):''}</div>
    ${field('name')}
    <div class="model-settings"><div class="group-name"><h3>Góc nhìn và ánh sáng</h3>
    ${button('reset-view','rotate-ccw','Đặt lại')}</div>
    ${['angle','tilt','magnify','lighting','autoRotate','rotationSpeed'].map(field).join('')}</div>
    <fieldset class="placements"><legend>Hiển thị mô hình tại</legend>
    ${destinations(doc).map(([p,label])=>{
      const obj=get(doc,p),selected=obj.models.includes(id),first=obj.defaultModel===id;
      return `<div class="placement"><label class="check"><input type="checkbox" data-models="${p}.models" value="${id}" ${selected?'checked':''}>${esc(label)}</label>
      ${selected?button('first-model',first?'circle-check':'eye',first?'Mở đầu':'Đặt mở đầu','data-path="'+p+'" aria-pressed="'+first+'"'+(first?' disabled':'')):''}</div>`;
    }).join('')}</fieldset>
    ${field('desc')}${field('audioSrc')}
    ${original?'':button('delete-model','trash-2','Xóa mô hình này','','remove')}`;
}
export function removeModel(doc,id) {
  if(Cham.modelKeys.includes(id))throw Error('Giữ lại các mô hình gốc.');
  if(doc.touchpoints.some(p=>p.modelKey===id))throw Error('Hãy chọn mô hình khác cho điểm chạm đang liên kết.');
  const areas=destinations(doc).map(([p])=>get(doc,p)).filter(o=>o.models.includes(id));
  if(areas.some(o=>o.models.length===1))throw Error('Cần chọn một mô hình khác để thay ở vị trí chỉ có mô hình này.');
  for(const o of areas) {
    o.models=o.models.filter(k=>k!==id);
    if(o.defaultModel===id)o.defaultModel=o.models[0];
  }
  delete doc.site.modelMeta[id];
}
