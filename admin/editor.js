import { sections, groups, get, put, caption, kinds, destinations, emptyItem } from './structure.js';
import { esc, icon, button, labels, last, parent, fieldsFor, embedTest, relative } from './fields.js';
import {studio,removeModel} from './studio.js';
import {mediaPicker} from './media.js';
import {connectionPanel} from './connections.js';

const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const work=$('#workspace'), frame=$('#frame'), dialog=$('#dialog'), fields=$('#fields');
const iconBtn=(act,name,label,attrs='')=>button(act,name,label,attrs,'',true);
let doc, head, saved, original, live, key='home', tab=0, stack=[], busy=false, creating=false;
let before=[],after=[],lastInput='',lastTime=0, previewTimer, device='desktop', toastTimer;
let inbox=[], imageList=[], pickPath='', incoming=null;
const here=()=>({key,tab,stack:[...stack]});
const current=()=>groups(doc,key)[tab];
const snapshot=()=>({data:JSON.stringify(doc),...here()});
const dirty=()=>JSON.stringify(doc)!==saved;
const stamp=date=>new Date(date).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'});
const status=msg=>{$('#login-note').textContent=msg;};
function note(msg) {
  clearTimeout(toastTimer);
  $('#notice').textContent=msg;
  $('#notice').classList.add('on');
  toastTimer=setTimeout(()=>$('#notice').classList.remove('on'),3200);
}
function error(err) {
  const el=$('#banner');
  el.hidden=false;
  el.innerHTML=`<span>${esc(err.message)}</span>${err.code===409?button('download','download','Tải bản đang sửa')+button('reload','refresh-cw','Tải lại'):''}${err.code===401?button('signin','lock-keyhole','Đăng nhập'):''}${iconBtn('dismiss','x','Đóng thông báo')}`;
  if(err.field) {
    const input=document.getElementById('f-'+err.field);
    if(input) {
      input.setAttribute('aria-invalid','true');
      document.getElementById('err-'+err.field).textContent=err.message;
      input.closest('details')?.setAttribute('open','');
      input.focus();
    }
  }
}
async function api(url,data,method=data?'POST':'GET') {
  const form=data instanceof FormData;
  if(form&&window.CHAM_WEB&&data.get('file')?.size>4*1024*1024)throw Error('Tệp tải lên trên web tối đa 4 MB. Với tệp lớn hơn, hãy dùng trang quản trị trên máy.');
  let res;
  try {
    res=await fetch('/api/'+url,{method,headers:{'X-Cham':'1',...(!form&&data?{'Content-Type':'application/json'}:{})},
      body:form?data:JSON.stringify(data),signal:AbortSignal.timeout(form?120000:24000),cache:'no-store'});
  } catch {throw Error('Chưa kết nối được máy chủ. Nội dung vẫn còn ở đây, hãy thử lại.');}
  const r=await res.json().catch(()=>null);
  if(res.status===413)throw Error('Dung lượng quá lớn. Hãy chọn tệp nhỏ hơn.');
  if (!res.ok||!r) throw Object.assign(Error(r?.error||'Máy chủ chưa xác nhận thao tác.'),{code:res.status,field:r?.field});
  return r;
}
function modal(title,html,wide=false) {
  dialog.classList.toggle('wide',wide);
  dialog.innerHTML=`<div class="dialog-title"><h2 id="dialog-title">${esc(title)}</h2>${iconBtn('close','x','Đóng')}</div><div class="dialog-body">${html}<p role="alert" class="dialog-error"></p></div>`;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  // Inbox and image flows replace an already-open dialog. Move focus into the
  // replacement so keyboard and screen-reader users do not land on a removed node.
  (dialog.querySelector('[autofocus]') || dialog.querySelector('button:not(:disabled), input:not([hidden]), select, textarea, a[href]'))?.focus();
}
dialog.addEventListener('close',()=>{if(!dialog.open)dialog.innerHTML='';});
const footer=(name,label,art='check',attrs='',danger=false)=>`<div class="dialog-actions">${button('close','x','Hủy')+button(name,art,label,attrs,danger?'danger':'primary')}</div>`;
function checkpoint(field) {
  const now=Date.now();
  if (!field||field!==lastInput||now-lastTime>1300) {
    before.push(snapshot());
    if(before.length>40)before.shift();
  }
  lastInput=field;
  lastTime=now;
  after=[];
}
function undo(source,dest) {
  if(!source.length)return;
  dest.push(snapshot());
  const s=source.pop();
  doc=JSON.parse(s.data);
  key=s.key;tab=s.tab;stack=s.stack;
  lastInput='';
  render(true);
}
function toolbar() {
  const changed=dirty();
  const message=busy?'Đang lưu…':changed?'Chưa lưu':head.published?'Đang hiển thị':'Đã lưu nháp';
  $('#save-state').innerHTML=icon(changed?'clock-3':busy?'loader-circle':'circle-check')+'<span>'+message+'</span>';
  $('#save-state').classList.toggle('changed',changed);
  $('[data-act="save"]').disabled=busy||!changed;
  $('[data-act="publish"]').disabled=busy||(!changed&&head.published);
  $('[data-act="undo"]').disabled=busy||!before.length;
  $('[data-act="redo"]').disabled=busy||!after.length;
  $('#editor').inert=busy;
  $('#sidebar').inert=busy;
  work.setAttribute('aria-busy',String(busy));
}
function chrome() {
  $('#connections').innerHTML=icon('settings-2')+'Hệ thống'+icon('chevron-right');
  $('[data-act="menu"].menu-button').innerHTML=icon('menu');
  $('.undo-group').innerHTML=iconBtn('undo','undo-2','Hoàn tác')+iconBtn('redo','redo-2','Làm lại');
  for(const [act,art,name] of [['save','save','Lưu nháp'],['publish','send','Đăng lên web'],['mobile-preview','eye','Xem trước']]) {
    const b=$('[data-act="'+act+'"]');
    b.innerHTML=icon(art)+'<span>'+name+'</span>';
    b.setAttribute('aria-label',name);
  }
  $('.sidebar-start').innerHTML=button('compose','square-pen','Viết bài mới','','compose')+iconBtn('search','search','Tìm nội dung');
  $('#sections').innerHTML=Object.entries(sections).filter(([k])=>k!=='site').map(([k,[name,art]])=>button('section',art,name,'data-key="'+k+'"')).join('');
  $('#utilities').innerHTML=button('inbox','inbox','Bài gửi đến')+button('library','images','Thư viện ảnh')+button('sound','music','Thư viện âm thanh')+button('history','history','Lịch sử chỉnh sửa')+button('section','settings-2','Giao diện và menu','data-key="site"');
  $('#account').innerHTML=`<a href="/" target="_blank" rel="noopener">${icon('external-link')}Mở trang web</a>${iconBtn('logout','log-out','Đăng xuất')}`;
  $('.device').innerHTML=iconBtn('desktop','monitor','Máy tính')+iconBtn('phone','smartphone','Điện thoại');
  $('#expand').innerHTML=iconBtn('zoom','expand','Mở rộng bản xem trước')+button('edit-view','pencil','Sửa tiếp','','edit-view');
  $('.preview-foot').innerHTML=`<span>${icon('eye')}Bản xem trước</span><a href="/" target="_blank" rel="noopener">Xem bản đang đăng ${icon('external-link')}</a>`;
  frame.src='/?preview=1';
}

function sizeFrame() {
  const area=$('.preview-space');
  const room=area.clientWidth-24, height=area.clientHeight-24;
  if(room<=0||height<=0)return;
  const width=device==='phone'?390:Math.max(key==='studio'?800:1190,room);
  const scale=Math.min(1,room/width);
  const box=$('.frame-box');
  box.scrollTop=box.scrollLeft=0;
  box.style.width=width*scale+'px';
  box.style.height=height+'px';
  Object.assign(frame.style,{width:width+'px',height:Math.floor(height/scale)+'px',transform:'scale('+scale+')'});
  for (const a of ['desktop','phone']) $('[data-act="'+a+'"]').setAttribute('aria-pressed',String(device===a));
}
new ResizeObserver(sizeFrame).observe($('.preview-space'));
function preview(immediate=false) {
  clearTimeout(previewTimer);
  previewTimer=setTimeout(()=>{
    if(!doc||!frame.contentWindow)return;
    const group=current();
    let hash=sections[key][2],anchor=group.anchor;
    if(key==='site' && !tab) hash='hoc-tho-van';
    const path=stack.at(-1) || '';
    const selected=path && get(doc,path);
    const view=Cham.published(doc,group.hidden?anchor:undefined);
    if(key==='studio')view.site.modelMeta=doc.site.modelMeta;
    frame.contentWindow.postMessage({type:'cham-preview',hash,anchor,data:view,tab,key,path,
      item:selected?.id || '', index:path?Number(last(path)):null},location.origin);
    $('.preview-foot span').innerHTML=icon(group.hidden?'eye-off':'eye')+(group.hidden?'Dải đang ẩn':'Bản xem trước');
    const article=selected?.id&&['creative','collection'].includes(group.band?.type);
    $('.preview-foot a').href=key==='studio'?'/#home/home-models':'/#'+[hash,anchor,article&&selected.id].filter(Boolean).join('/');
  },immediate?0:160);
}
frame.addEventListener('load',()=>preview(true));
function move(keyName,tabIndex=0,path) {
  key=keyName;tab=tabIndex;stack=path?[path]:[];lastInput='';
  work.classList.remove('menu-open','view-only');
  $('.menu-button').setAttribute('aria-expanded','false');
  render();
}
function render(keep=false) {
  if(key==='studio'&&!current())tab=0;
  work.classList.toggle('studio',key==='studio');
  $('.preview-head h2').textContent=key==='studio'?'Xem thử 3D':'Xem trước';
  const list=groups(doc,key), group=list[tab], old=fields.scrollTop;
  const path=stack.at(-1);
  $$('#sidebar [data-act="section"]').forEach(el=>{
    if(el.dataset.key===key)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');
  });
  $('#location').innerHTML=`<div class="section-heading"><h1>${sections[key][0]}</h1>
    <div>${iconBtn('prev','chevron-left','Mục trước',tab===0?'disabled':'')+iconBtn('next','chevron-right','Mục sau',tab===list.length-1?'disabled':'')}</div></div>
    <select id="select-band" aria-label="Chọn dải nội dung">${list.map((g,i)=>`<option value="${i}" ${i===tab?'selected':''}>${esc(g.name)}${g.hidden?' (ẩn)':''}</option>`).join('')}</select>`;
  const groupTools=group.band ? `<div class="band-tools">${button('band-up','arrow-up','Đưa lên',tab===1?'disabled':'')+button('band-down','arrow-down','Đưa xuống',tab===list.length-1?'disabled':'')}</div>`:'';
  const item=path && get(doc,path);
  const back=()=>button('back','arrow-left','Danh sách','','back');
  const fixedCard=path && parent(path)==='exploreCards';
  fields.innerHTML=key==='studio'?studio(doc,group.anchor,fileNames):path?`<div class="crumb">${back()}${fixedCard?'':button('duplicate','copy','Nhân bản','data-path="'+path+'"')}</div>
    <h2 class="item-heading">${parent(path).endsWith('.quotes')?'Trích dẫn '+(Number(last(path))+1):esc(caption(item))}</h2>${fieldsFor(doc,path)}
    <div class="end-row">${fixedCard?'':button('remove','trash-2','Xóa mục','data-path="'+path+'"','remove')}${button('back','check','Xong','','outlined')}</div>`:
    group.paths.map(p=>fieldsFor(doc,p)).join('')+groupTools+(group.anchor==='kn-gui-bai'?button('inbox','inbox','Mở bài gửi đến','','outlined'):'');
  fields.scrollTop=keep?old:0;
  for(const el of fields.querySelectorAll('.audio-url')) {
    const name=fileNames.get(el.value);
    if(name)el.closest('.audio-box').querySelector('.asset-tools').insertAdjacentHTML('afterend','<span class="asset-name">'+esc(name)+'</span>');
  }
  toolbar();sizeFrame();preview(true);
}
function template(path) {
  const existing=get(doc,path);
  if(existing.length) return existing[0];
  let source=original;
  const parts=path.split('.');
  for(let i=0;i<parts.length;i++) {
    const k=parts[i];
    if (Array.isArray(source)) {
      if (parts[i-1]==='bands') source=source.find(b=>b.id===current().anchor);
      else source=source[0];
    } else source=source?.[k];
  }
  return source?.[0]||'';
}
function editRow(path,focusFirst=false) {
  stack.push(path);
  render();
  if(focusFirst)fields.querySelector('input,textarea')?.focus();
  else fields.focus({preventScroll:true});
}
function addItem(path,values={}) {
  const arr=get(doc,path), item=emptyItem(template(path));
  checkpoint();
  if (typeof item==='string') {
    arr.push('');
    render(true);
    document.getElementById('f-'+path+'.'+(arr.length-1))?.focus();
  } else {
    if (path.endsWith('touchpoints')) item.knowledge=[];
    Object.assign(item,values);
    arr.push(item);
    editRow(path+'.'+(arr.length-1),true);
  }
}
function changeOrder(path,delta) {
  const arr=get(doc,parent(path)),i=Number(last(path));
  if(i+delta<0||i+delta>=arr.length)return;
  checkpoint();
  [arr[i],arr[i+delta]]=[arr[i+delta],arr[i]];
  if (parent(path).endsWith('.bands')) tab+=delta;
  render(true);
}
function changedAreas() {
  const changes=[];
  for(const [id,m] of Object.entries(live.site.modelMeta))if(!doc.site.modelMeta[id])changes.push('Xóa mô hình · '+m.name);
  for (const k of Object.keys(sections)) {
    const xs=groups(doc,k);
    xs.forEach((g,i)=>{
      if(g.paths.some(p=>JSON.stringify(get(doc,p))!==JSON.stringify(get(live,p))))changes.push(sections[k][0]+' · '+g.name);
    });
  }
  return changes;
}

async function persist(action='save', target) {
  if(busy)return;
  if(action==='save'&&!dirty())return;
  busy=true;toolbar();$('#banner').hidden=true;
  try {
    const label=sections[key][0]+' · '+current().name;
    if(dirty() && ['publish','save','restore'].includes(action)) {
      head=await api('admin/content',{action:'save',rev:head.rev,data:doc,label});
      saved=JSON.stringify(head.data);
    }
    if(action!=='save') {
      head=await api('admin/content',{action,rev:head.rev,target,label:action==='publish'?'Đăng · '+changedAreas().join(', '):label});
      if(head.published)live=structuredClone(head.data);
      if(action==='restore'||action==='discard') {
        checkpoint();doc=structuredClone(head.data);stack=[];render();
      }
      saved=JSON.stringify(head.data);
    }
    note({save:'Đã lưu bản nháp',publish:'Đã đăng thay đổi lên web',restore:'Đã phục hồi vào bản nháp',discard:'Đã quay lại bản đang đăng'}[action]);
    if(incoming){
      const id=incoming;
      incoming=null;
      try{await api('admin/inbox/'+id,{state:'reviewed'},'PATCH');await refreshInbox();}
      catch{note('Đã lưu. Chưa cập nhật được trạng thái hộp thư.');}
    }
  } finally {busy=false;toolbar();}
}
function publishDialog() {
  const areas=changedAreas();
  modal('Đăng thay đổi lên web?',`<p>Tất cả thay đổi trong bản nháp sẽ được hiển thị công khai.</p>
    <ul class="changes">${areas.map(s=>'<li>'+esc(s)+'</li>').join('')}</ul>${footer('confirm-publish','Xác nhận đăng','send')}`);
}
async function historyDialog() {
  const list=await api('admin/history');
  if(!list.some(r=>r.rev===1))list.push({rev:1,label:'Bản gốc đã duyệt',actor:'CHẠM',published:true});
  modal('Lịch sử chỉnh sửa',`<div class="history-tools">${button('download','download','Tải bản đang sửa','','outlined')}${button('import','upload','Nhập từ tệp','','outlined')}<input type="file" accept=".json" id="json-file" hidden></div>
    ${list.map(r=>`<div class="version"><div><strong>${esc(r.label)}</strong><small>${r.created?stamp(r.created)+' · ':''}${esc(r.actor)} · ${r.published?'Đã đăng':'Bản nháp'}</small></div>
      ${r.rev===head.rev?'<strong>Hiện tại</strong>':button('restore','rotate-ccw','Khôi phục','data-rev="'+r.rev+'"')}</div>`).join('')}`);
}
function download() {
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));
  a.download='cham-noi-dung-'+new Date().toISOString().slice(0,10)+'.json';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function compose(inboxItem=null) {
  const all=destinations(doc);
  const type=inboxItem?.type?.includes('video')||inboxItem?.type?.includes('podcast')?'media':inboxItem?.type?.includes('Tranh')?'gallery':'creative';
  const preferred=all.find(d=>d.type===type&&inboxItem?.section?.startsWith(sections[d.key][0].slice(0,7)))||all.find(d=>d.type===type);
  const choices=Object.entries(kinds).map(([key,[label,art]])=>`<button class="kind" data-act="kind" data-kind="${key}" aria-pressed="${type===key}">${icon(art)}${esc(label)}</button>`).join('');
  modal('Viết bài mới',`<div class="choices">${choices}</div>
    <label for="destination">Đăng vào dải</label><select id="destination"></select>
    ${footer('begin','Bắt đầu viết','pencil',inboxItem?'data-id="'+inboxItem.id+'"':'')}`);
  showDestinations(type,preferred.path);
}
function showDestinations(type,selected) {
  $$('.kind').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===type)));
  $('#destination').innerHTML=destinations(doc).filter(d=>d.type===type).map(d=>
    `<option value="${d.path}" ${d.path===selected?'selected':''}>${esc(sections[d.key][0])} · Dải ${d.idx} · ${esc(d.band.navLabel)}${d.band.hidden?' (ẩn)':''}</option>`).join('');
}
function begin(id) {
  const dest=destinations(doc).find(d=>d.path===$('#destination').value);
  const p=inbox.find(r=>r.id===id)?.payload;
  const values={};
  if(p){
    values.title=p.title;
    if(dest.type==='creative'||dest.type==='collection') Object.assign(values,{author:p.name,body:p.content,tag:p.type});
    else if(dest.type==='media') Object.assign(values,{kind:p.type,embedUrl:Cham.embed(p.content)?p.content:'',desc:p.content});
    else values.desc=p.content;
    incoming=id;
  }
  dialog.close();
  move(dest.key,dest.idx);
  addItem(dest.path,values);
}
function findContent() {
  modal('Tìm nội dung',`<input id="find-text" type="search" autofocus aria-label="Từ khóa" placeholder="Tên bài, sách hoặc dải…"><div id="matches"></div>`);
  const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replaceAll('đ','d');
  const entries=[];
  for(const [k,[name]] of Object.entries(sections))groups(doc,k).forEach((g,i)=>{
    const add=(label,path='')=>entries.push({k,i,path,label,meta:name+' · '+g.name});
    add(g.name);
    for(const p of g.paths) {
      const obj=get(doc,p);
      const arrays=Array.isArray(obj)?[[p,obj]]:typeof obj==='object'?Object.entries(obj).filter(([,v])=>Array.isArray(v)).map(([f,v])=>[p+'.'+f,v]):[];
      for(const [p0,a] of arrays)a.forEach((r,j)=>{if(typeof r==='object')add(caption(r),p0+'.'+j);});
    }
  });
  function filter(){
    const q=norm($('#find-text').value);
    $('#matches').innerHTML=entries.filter(e=>norm(e.label+' '+e.meta).includes(q)).slice(0,80).map(e=>`<button class="match" data-act="found" data-key="${e.k}" data-tab="${e.i}" data-path="${e.path}">${esc(e.label)}<small>${esc(e.meta)}</small></button>`).join('')||'<p>Không có kết quả.</p>';
  }
  $('#find-text').oninput=filter;filter();
}

async function refreshInbox(){
  inbox=await api('admin/inbox');
  const count=inbox.filter(r=>r.state==='pending').length;
  $('#utilities [data-act="inbox"] span').textContent='Bài gửi đến'+(count?' ('+count+')':'');
}
async function showInbox(filter='pending'){
  await refreshInbox();
  const list=inbox.filter(r=>r.state===filter);
  modal('Bài gửi đến',`<div class="filters">${['pending','reviewed','archived'].map((s,i)=>button('inbox',['inbox','check','archive'][i],['Chờ duyệt','Đã xem','Lưu trữ'][i],
    'data-state="'+s+'" aria-pressed="'+(s===filter)+'"')).join('')}</div>
    ${list.map(r=>`<button class="match" data-act="message" data-id="${r.id}"><strong>${esc(r.payload.title||r.payload.content.slice(0,100))}</strong><small>${esc(r.payload.name||'Ẩn danh')} · ${stamp(r.created)}</small></button>`).join('')||'<p class="quiet">Không có bài trong mục này.</p>'}`,true);
}
function message(id){
  const r=inbox.find(x=>x.id===id),p=r.payload;
  const attrs='data-id="'+id+'"';
  modal(p.title||'Lời nhắn',`<p><strong>${esc(p.name||'Ẩn danh')}</strong> · ${esc(p.school)} · ${stamp(r.created)}</p>
    <p>${esc(p.email)} ${esc(p.type)} ${esc(p.section)}</p>
    <p class="letter">${esc(p.content)}</p><p>${esc(p.source)}</p>
    ${p.file?`<a download href="/api/admin/inbox/${id}/file">${icon('download')}${esc(p.file.name)}</a>`:''}
    <div class="dialog-actions">${button('inbox','arrow-left','Trở lại','data-state="'+r.state+'"')}
      ${button('mark',r.state==='archived'?'inbox':'archive',r.state==='archived'?'Bỏ lưu trữ':'Lưu trữ',attrs+' data-state="'+(r.state==='archived'?'pending':'archived')+'"')}
      ${r.state==='archived'?button('purge','trash-2','Xóa hẳn',attrs,'remove'):''}
      ${button('make-draft','pencil','Chuyển thành nháp',attrs,'primary')}</div>`,true);
}
function draftFrom(id) {
  const r=inbox.find(item=>item.id===id);
  if(r.payload.kind==='work')return compose({...r.payload,id});
  dialog.close();
  move('connect',2);
  incoming=id;
  addItem('initialReflections',{author:r.payload.name||'Bạn đọc ẩn danh',date:new Date(r.created).toLocaleDateString('vi-VN'),text:r.payload.content});
}
async function images(path='') {
  pickPath=path;
  imageList=await api('admin/images');
  modal(path?'Chọn ảnh':'Thư viện ảnh',`<div class="image-actions"><input type="search" id="find-image" placeholder="Tìm tên ảnh" aria-label="Tìm ảnh">
    ${button('upload','upload','Tải ảnh lên','','primary')}<input type="file" hidden id="upload" accept="image/jpeg,image/png,image/webp"></div>
    <div class="pictures"></div>`,true);
  const filter=()=>{
    const term=$('#find-image').value.toLowerCase();
    $('.pictures').innerHTML=imageList.map((img,i)=>!img.name.toLowerCase().includes(term)?'':
      `<button type="button" class="picture" data-act="choose" data-i="${i}"><img src="${esc(relative(img.url))}" alt="" loading="lazy"><span>${esc(img.name)}</span></button>`).join('')||'<p>Không tìm thấy ảnh.</p>';
  };
  $('#find-image').oninput=filter;filter();
}
function choose(img) {
  if (!pickPath) {
    modal(img.name,`<img class="inspect" alt="" src="${esc(relative(img.url))}"><div class="dialog-actions">${button('library','arrow-left','Thư viện ảnh')}${button('copy-link','copy','Sao chép đường dẫn','data-url="'+esc(img.url)+'"','primary')}</div>`,true);
    return;
  }
  checkpoint();
  put(doc,pickPath,img.url);
  dialog.close();
  render(true);
  document.getElementById('f-'+pickPath)?.focus({preventScroll:true});
}
async function upload(file) {
  if(!file)return;
  const payload=new FormData();payload.set('file',file);
  const b=$('[data-act="upload"]');
  b.disabled=true;b.textContent='Đang tải…';
  try{
    const img=await api('admin/images',payload);
    if(dialog.open && b.isConnected)choose(img);
  }finally{b.disabled=false;b.innerHTML=icon('upload')+'Tải ảnh lên';}
}
async function importDoc(file) {
  if(!file)return;
  if(file.size>6*1024*1024)throw Error('Tệp nội dung quá lớn.');
  let value;
  try{value=JSON.parse(await file.text());}catch{throw Error('Tệp không đúng định dạng JSON.');}
  modal('Nhập bản sao vào bản nháp?',`<p>${esc(file.name)}</p>${footer('import-confirm','Nhập bản nháp','upload')}`);
  $('[data-act="import-confirm"]').onclick=async e=>{
    e.stopPropagation();e.currentTarget.disabled=true;
    try {
      if(dirty())await persist();
      head=await api('admin/content',{rev:head.rev,action:'save',data:value,label:'Nhập bản sao'});
      checkpoint();doc=head.data;saved=JSON.stringify(doc);dialog.close();move('home');
    } catch(err){$('.dialog-error').textContent=err.message;}
  };
}

const fileNames=new Map([['assets/audio/thuyet-minh-logo.wav','Thuyết minh logo gốc.wav']]);
const assets=mediaPicker({api,modal,dialog,report,apply(path,file){
  fileNames.set(file.url,file.name);
  checkpoint();
  if(dialog.open)dialog.close();
  if(path==='new') {
    const id='custom-'+crypto.randomUUID();
    doc.site.modelMeta[id]={...Cham.modelDefaults,modelSrc:file.url,name:file.name.replace(/\.glb$/i,''),desc:''};
    doc.site.home.models.push(id);
    move('studio',Object.keys(doc.site.modelMeta).indexOf(id));
    note('Đã thêm vào bản nháp trang chủ.');
  } else {
    put(doc,path,file.url);
    render(true);
    fields.querySelector('[data-act="direct"][data-path="'+path+'"]')?.focus({preventScroll:true});
    note('Đã chọn '+file.name);
  }
}});
function connections(tab='supabase'){
  work.classList.remove('menu-open');
  $('.menu-button').setAttribute('aria-expanded','false');
  connectionPanel({api,dialog,modal,tab});
}
async function act(b) {
  const {act:a,path:p,key:k,tab:i,id,rev,state}=b.dataset;
  if(a==='show-password') {
    const input=$('#password');
    input.type=input.type==='password'?'text':'password';
    b.innerHTML=icon(input.type==='password'?'eye':'eye-off');
    b.title=input.type==='password'?'Hiện mật khẩu':'Ẩn mật khẩu';
    b.setAttribute('aria-label',b.title);return;
  }
  if(a==='close')return dialog.close();
  if(busy)return;
  switch(a){
    case 'menu':$('.menu-button').setAttribute('aria-expanded',String(work.classList.toggle('menu-open')));break;
    case 'section':move(k);break;
    case 'found':dialog.close();move(k,Number(i),p);break;
    case 'prev':move(key,tab-1);break;
    case 'next':move(key,tab+1);break;
    case 'edit':editRow(p);break;
    case 'back':{
      const old=stack.pop();render();
      fields.querySelector('[data-act="edit"][data-path="'+old+'"]')?.focus();
      break;
    }
    case 'undo':undo(before,after);break;
    case 'redo':undo(after,before);break;
    case 'add':addItem(p);break;
    case 'up':case 'down':changeOrder(p,a==='up'?-1:1);break;
    case 'band-up':case 'band-down':changeOrder(key+'.bands.'+(tab-1),a==='band-up'?-1:1);break;
    case 'duplicate':{
      const copy=structuredClone(get(doc,p));
      if(copy.id)copy.id=crypto.randomUUID();
      if(copy.title)copy.title+=' (bản sao)';
      const arr=get(doc,parent(p));
      checkpoint();arr.push(copy);
      stack[stack.length-1]=parent(p)+'.'+(arr.length-1);render();break;
    }
    case 'remove':modal('Xóa mục này khỏi bản nháp?',`<p>${esc(caption(get(doc,p)))}</p>${footer('remove-now','Xóa mục','trash-2','data-path="'+p+'"',true)}`);break;
    case 'remove-now': {
      dialog.close();checkpoint();
      get(doc,parent(p)).splice(Number(last(p)),1);
      if(stack.at(-1)===p)stack.pop();
      render(true);
      note('Đã xóa khỏi bản nháp. Có thể hoàn tác.');
      break;
    }
    case 'search':findContent();break;
    case 'connections':connections();break;
    case 'compose':compose();break;
    case 'kind':showDestinations(b.dataset.kind);break;
    case 'begin':begin(id);break;
    case 'play':{
      const src=Cham.embed(get(doc,p));
      if(src)modal('Phát thử',`<iframe class="video-test" allowfullscreen title="Phát thử" src="${esc(src)}"></iframe>`,true);
      break;
    }
    case 'inbox':await showInbox(state);break;
    case 'message':message(id);break;
    case 'make-draft':draftFrom(id);break;
    case 'mark':await api('admin/inbox/'+id,{state},'PATCH');await showInbox();break;
    case 'purge':modal('Xóa vĩnh viễn bài gửi?',`<p>Bài gửi và tệp gốc sẽ bị xóa. Thao tác này không thể hoàn tác.</p>${footer('delete','Xóa hẳn','trash-2','data-id="'+id+'"',true)}`);break;
    case 'delete':await api('admin/inbox/'+id,{},'DELETE');await showInbox('archived');break;
    case 'desktop':case 'phone':device=a;sizeFrame();preview();break;
    case 'zoom':{
      const open=work.classList.toggle('zoom');
      b.title=open?'Thu nhỏ':'Mở rộng bản xem trước';b.setAttribute('aria-label',b.title);b.innerHTML=icon(open?'shrink':'expand');break;
    }
    case 'mobile-preview':work.classList.add('view-only');device='phone';sizeFrame();preview(true);break;
    case 'edit-view':work.classList.remove('view-only','zoom');device='desktop';sizeFrame();break;
    case 'library':case 'pick':await images(p);break;
    case 'sound':await assets.list('audio',p);break;
    case 'models':await assets.list('model',p);break;
    case 'direct':case 'file-picker':assets.pick(b.dataset.kind||'audio',p,b);break;
    case 'clear-audio':case 'restore-model':checkpoint();put(doc,p,'');render(true);break;
    case 'reset-view':{
      checkpoint();
      const {modelSrc,audioSrc,...defaults}=Cham.modelDefaults;
      Object.assign(doc.site.modelMeta[current().anchor],defaults);
      render(true);break;
    }
    case 'first-model':checkpoint();get(doc,p).defaultModel=current().anchor;render(true);break;
    case 'delete-model':modal('Xóa mô hình khỏi bản nháp?',`<p>${esc(current().name)} sẽ được gỡ khỏi các vị trí hiển thị. Tệp GLB vẫn còn trong thư viện.</p>${footer('confirm-model','Xóa mô hình','trash-2','',true)}`);break;
    case 'confirm-model':checkpoint();removeModel(doc,current().anchor);dialog.close();move('studio');break;
    case 'choose':choose(imageList[Number(b.dataset.i)]);break;
    case 'upload':$('#upload').click();break;
    case 'copy-link':await navigator.clipboard.writeText(b.dataset.url);dialog.close();note('Đã sao chép đường dẫn');break;
    case 'clear-image':checkpoint();put(doc,p,'');render(true);break;
    case 'history':await historyDialog();break;
    case 'download':download();break;
    case 'import':$('#json-file').click();break;
    case 'restore':modal('Khôi phục bản số '+rev+'?',`<p>Phiên bản này sẽ trở thành bản nháp. Trang công khai vẫn giữ nguyên.</p>${footer('confirm-restore','Khôi phục','rotate-ccw','data-rev="'+rev+'"')}`);break;
    case 'confirm-restore':dialog.close();await persist('restore',Number(rev));break;
    case 'save':await persist();break;
    case 'publish':publishDialog();break;
    case 'confirm-publish':dialog.close();await persist('publish');break;
    case 'dismiss':$('#banner').hidden=true;break;
    case 'reload':location.reload();break;
    case 'signin':return showLogin(false);
    case 'logout':modal('Đăng xuất?',`<p>${dirty()?'Các thay đổi chưa lưu sẽ bị mất.':'Kết thúc phiên quản trị trên máy này.'}</p>${footer('leave','Đăng xuất','log-out')}`);break;
    case 'leave':await api('logout',{});doc=null;location.reload();break;
  }
}

function report(e){
  if(dialog.open && $('.dialog-error'))$('.dialog-error').textContent=e.message;
  else error(e);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');
  if(b&&!b.disabled)act(b).catch(report);
});
document.addEventListener('change',e=>{
  const input=e.target;
  if(input.id==='select-band')move(key,Number(input.value));
  if(input.id==='json-file')importDoc(input.files[0]).catch(report);
  if(input.id==='upload')upload(input.files[0]).catch(report);
  const path=input.dataset.models;
  if(path){
    const arr=get(doc,path),v=input.value;
    if(arr.length===1&&!input.checked){input.checked=true;note('Cần giữ một mô hình.');return;}
    checkpoint();
    if(input.checked)arr.push(v);else arr.splice(arr.indexOf(v),1);
    const object=get(doc,parent(path));
    if(!arr.includes(object.defaultModel))object.defaultModel=arr[0];
    render(true);
  }
});

fields.addEventListener('input',e=>{
  const el=e.target,p=el.dataset.field;
  if(!p||busy)return;
  checkpoint(p);
  const value=el.type==='checkbox'?el.checked:typeof get(doc,p)==='number'?Number(el.value):el.value;
  put(doc,p,value);
  if(el.type==='range'){
    const out=el.closest('.tuner').querySelector('output');
    out.textContent=value+out.dataset.unit;
  }
  if(key==='studio'&&last(p)==='name')$('#select-band').selectedOptions[0].textContent=value;
  if(el.classList.contains('audio-url')) {
    const box=el.closest('.audio-box'),audio=box.querySelector('audio');
    box.querySelector('.asset-name')?.remove();
    audio.pause();
    const valid=/^(https:\/\/|assets\/audio\/|\/media\/)/i.test(value);
    if(valid)audio.src=relative(value);else audio.removeAttribute('src');
    audio.hidden=!valid;
    box.querySelector('[data-act="clear-audio"]').hidden=!value;
  }
  el.removeAttribute('aria-invalid');
  const err=document.getElementById('err-'+p);
  if(err)err.textContent='';
  const test=fields.querySelector('[data-embed="'+p+'"]');
  if(test)test.innerHTML=embedTest(p,value);
  if(el.classList.contains('image-url')){
    const img=el.closest('.field').querySelector('img');
    if(img)img.src=relative(value);
  }
  if (last(p)==='title'&&$('.item-heading'))$('.item-heading').textContent=value;
  if(last(p)==='hidden'||last(p)==='navLabel'){
    const group=current();
    $('#select-band').selectedOptions[0].textContent=group.name+(group.hidden?' (ẩn)':'');
  }
  if (last(parent(p))==='options') {
    const select=document.getElementById('f-'+parent(parent(p))+'.answer');
    if(select)select.options[Number(last(p))].textContent=(Number(last(p))+1)+'. '+value;
  }
  toolbar();preview();
});
document.addEventListener('error',e=>{
  if(e.target instanceof HTMLImageElement&&!e.target.src.endsWith('/assets/empty.svg'))e.target.src='/assets/empty.svg';
},true);
window.addEventListener('beforeunload',e=>{
  if(doc&&dirty()){e.preventDefault();e.returnValue='';}
});
document.addEventListener('keydown',e=>{
  if(!doc||dialog.open||work.hidden||busy)return;
  if(e.key==='Escape')work.classList.remove('menu-open','view-only','zoom');
  if(!e.ctrlKey&&!e.metaKey)return;
  const k=e.key.toLowerCase();
  if(k==='s'){e.preventDefault();persist().catch(report);}
  if(k==='k'){e.preventDefault();findContent();}
  if(k==='z'&&!e.target.matches('textarea,input')){
    e.preventDefault();if(e.shiftKey)undo(after,before);else undo(before,after);
  }
});
function showLogin(create) {
  creating=create;
  work.hidden=true;
  $('#access').hidden=false;
  $('#login').hidden=false;
  $('#verify').hidden=!create;
  $('#verify input').required=create;
  $('#password').autocomplete=create?'new-password':'current-password';
  $('#login [type=submit]').textContent=create?'Tạo mật khẩu và mở quản trị':'Đăng nhập';
  $('#login [type=button]').innerHTML=icon('eye');
  status(create?'Đặt mật khẩu riêng từ 12 ký tự cho lần sử dụng đầu tiên trên máy này.':window.CHAM_WEB?'Dùng mật khẩu quản trị để quản lý nội dung. Phiên đăng nhập kéo dài 4 giờ.':'Đăng nhập để chỉnh sửa và đăng bài.');
  $('#password').focus();
}
function shortcut(){
  if(!doc)return false;
  if(['#supabase','#mcp'].includes(location.hash)){
    render(true);connections(location.hash.slice(1));return true;
  }
  if(location.hash.startsWith('#bai/')){
    const id=location.hash.slice(5);
    for(const dest of destinations(doc)){
      const i=get(doc,dest.path).findIndex(item=>item.id===id);
      if(i<0)continue;
      if(dialog.open)dialog.close();
      move(dest.key,dest.idx,dest.path+'.'+i);
      return true;
    }
    note('Chưa tìm thấy bài. Hãy lưu nội dung đang sửa rồi tải lại trang.');
    return false;
  }
  if(location.hash==='#studio')move('studio');
  else if(location.hash==='#logo')move('home',1);
  else if(location.hash==='#trich-dan')move('loiBac',groups(doc,'loiBac').findIndex(g=>g.anchor==='lb-d2'));
  else return false;
  return true;
}
window.addEventListener('hashchange',shortcut);
async function enter(){
  const firstOpen=!doc;
  if(!doc){
    head=await api('admin/content');
    original=(await api('admin/history/1')).data;
    live=(await api('admin/history/'+head.liveRev)).data;
    doc=structuredClone(head.data);saved=JSON.stringify(doc);
    const lists=await Promise.all(['audio','model'].map(kind=>api('admin/'+kind).catch(()=>[])));
    for(const f of lists.flat())fileNames.set(f.url,f.name);
    chrome();
    refreshInbox().catch(report);
  }
  $('#access').hidden=true;work.hidden=false;
  if(window.CHAM_WEB)$('.identity span').textContent='Toàn quyền quản trị';
  $('#banner').hidden=true;
  if(firstOpen&&shortcut())return;
  render(true);
}
$('#login').addEventListener('submit',async e=>{
  e.preventDefault();
  const form=e.target,b=form.querySelector('[type=submit]');
  if(b.disabled)return;
  b.disabled=true;
  try{
    const password=$('#password').value;
    if(creating&&password!==form.elements.verify.value)throw Error('Hai mật khẩu chưa trùng nhau.');
    await api('login',{password,create:creating});
    form.reset();$('#login-error').textContent='';
    await enter();
  }catch(err){$('#login-error').textContent=err.message;}
  finally{b.disabled=false;}
});
api('session').then(s=>{window.CHAM_WEB=s.web===true;return s.authenticated?enter():showLogin(s.setup);}).catch(e=>status(e.message+' Hãy tải lại trang.'));
