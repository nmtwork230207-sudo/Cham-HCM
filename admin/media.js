import {button,esc,relative} from './fields.js';

export function mediaPicker({api,modal,dialog,apply,report}) {
  const controls=(kind,path)=>{
    const model=kind==='model';
    return `<div class="image-actions">
      ${button('file-picker','upload',model?'Tải mô hình GLB':'Tải âm thanh','data-path="'+path+'" data-kind="'+kind+'"','primary')}
      <input type="search" id="media-query" placeholder="Tìm theo tên tệp" aria-label="Tìm theo tên tệp"></div>
      <p class="media-note">${model?'GLB 2.0 có ảnh nhúng, không nén Draco hoặc Meshopt':'MP3, WAV (PCM) hoặc M4A (AAC)'}, tối đa ${window.CHAM_WEB?4:20} MB.
      ${path==='new'?'Mô hình mới được thêm vào bản nháp trang chủ. Bạn có thể đổi vị trí trước khi đăng.':''}</p>
      <div class="media-list"></div>`;
  };
  let version=0;
  async function list(kind,path='') {
    const model=kind==='model', ticket=++version;
    modal(model?path==='new'?'Thêm mô hình 3D':'Chọn tệp GLB':'Thư viện âm thanh',controls(kind,path),true);
    const target=dialog.querySelector('.media-list'),search=dialog.querySelector('#media-query');
    target.textContent='Đang mở thư viện…';
    const files=await api('admin/'+kind);
    if(ticket!==version||!target.isConnected)return;
    function filter() {
      const term=search.value.trim().toLowerCase();
      target.innerHTML=files.map((f,i)=>!f.name.toLowerCase().includes(term)?'':
        `<div class="asset-row"><div><strong>${esc(f.name)}</strong>
        ${model?'':'<audio controls preload="none" src="'+esc(relative(f.url))+'" aria-label="Nghe thử '+esc(f.name)+'"></audio>'}</div>
        ${path?button('use-file','check','Chọn','data-i="'+i+'"','outlined'):button('copy-link','copy','Chép liên kết','data-url="'+esc(f.url)+'"')}</div>`
      ).join('')||`<p class="quiet">${term?'Không tìm thấy tệp phù hợp.':'Chưa có tệp. Bấm nút tải lên để thêm tệp đầu tiên.'}</p>`;
    }
    target.onclick=e=>{
      const btn=e.target.closest('[data-act="use-file"]');
      if(btn)apply(path,files[Number(btn.dataset.i)]);
    };
    search.oninput=filter;
    filter();
  }
  function pick(kind,path,btn) {
    const input=document.createElement('input');
    input.type='file';
    input.accept=kind==='model'?'.glb':'.mp3,.wav,.m4a,audio/mpeg,audio/wav,audio/mp4';
    input.onchange=async()=>{
      const file=input.files[0];
      if(!file)return;
      const old=btn.innerHTML;
      btn.disabled=true;btn.textContent='Đang tải…';
      const holder=btn.closest('dialog')||btn.closest('.audio-box');
      if(holder)holder.inert=true;
      try {
        const mb=window.CHAM_WEB?4:20;
        if(file.size>mb*1024*1024)throw Error('Vui lòng chọn tệp tối đa '+mb+' MB.');
        const payload=new FormData();payload.set('file',file);
        const row=await api('admin/'+kind,payload);
        if(!btn.isConnected)return;
        if(path)apply(path,row);
        else await list(kind);
      } catch(e){if(btn.isConnected)report(e);}
      finally{if(holder)holder.inert=false;btn.disabled=false;btn.innerHTML=old;}
    };
    input.click();
  }
  document.addEventListener('play',e=>{
    if(e.target instanceof HTMLAudioElement)document.querySelectorAll('audio').forEach(a=>{if(a!==e.target)a.pause();});
  },true);
  return {list,pick};
}
