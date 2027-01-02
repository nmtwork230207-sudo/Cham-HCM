import { get, caption, fixed, internal, imageFields, sections } from './structure.js';
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const icon = name => `<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" fill="none" stroke-linecap="round" stroke-linejoin="round">${window.ICONS[name] || ''}</svg>`;
export const button = (act, artwork, label, attrs='', cls='', only=false) =>
  `<button type="button" class="${cls} ${only?'icon':''}" data-act="${act}" title="${esc(label)}" aria-label="${esc(label)}" ${attrs}>${icon(artwork)}${only?'':'<span>'+esc(label)+'</span>'}</button>`;
export const labels = {
  name:'Tên',title:'Tiêu đề',subtitle:'Dòng giới thiệu',kicker:'Dòng trên tên dự án',slogan:'Khẩu hiệu',poem:'Bài thơ',credit:'Ghi công',
  logoStory:'Thuyết minh biểu trưng',audioSrc:'Bản thu âm',autoPlay:'Tự phát khi mở thuyết minh logo',buttonLabel:'Tên nút',intro:'Lời giới thiệu',pillars:'Các ý chính',
  autoRotate:'Tự xoay khi mở',rotationSpeed:'Tốc độ xoay',angle:'Góc xoay ngang',tilt:'Góc nghiêng',magnify:'Phóng đại',lighting:'Ánh sáng',
  label:'Tên hiển thị',desc:'Mô tả ngắn',channels:'Các kênh của CHẠM',handle:'Tên tài khoản',url:'Đường dẫn liên quan',homeIntro:'Lời ngỏ',
  paragraphs:'Các đoạn văn',highlights:'Điểm nổi bật',exploreCards:'Thẻ phân khu',imgSrc:'Ảnh minh họa',cta:'Tên nút',homeGallery:'Ảnh trong thư viện',
  tag:'Thể loại',cls:'Cách trình bày ảnh',heroBg:'Ảnh bìa',content:'Nội dung',lead:'Lời dẫn',imgCaption:'Chú thích ảnh',points:'Các ý chính',
  quoteGroups:'Nhóm lời dạy',quotes:'Các trích dẫn',text:'Nội dung',source:'Nguồn',books:'Sách và tài liệu',authorYear:'Tác giả và năm xuất bản',
  sourceCredit:'Nguồn ảnh',excerpt:'Trích đoạn',items:'Danh sách',journeyInfographic:'Hành trình',milestones:'Các dấu mốc',year:'Năm hoặc giai đoạn',
  place:'Địa điểm',significance:'Ý nghĩa',defaultModel:'Mô hình mở đầu',models:'Mô hình hiển thị',category:'Nhóm bộ lọc',kind:'Loại nội dung',
  duration:'Thời lượng',sourceLabel:'Kênh phát',embedUrl:'Liên kết hoặc mã nhúng',transcript:'Lời dẫn hoặc bản chép lời',body:'Nội dung đầy đủ',
  ebookTitle:'Tên sách điện tử',ebookChapters:'Các chương',summaryTable:'Bảng tổng hợp',caption:'Tên bảng',columns:'Số thẻ trên máy tính',
  rows:'Các dòng',genre:'Thể loại',core:'Giá trị cốt lõi',bandId:'Dải liên kết',work:'Tác phẩm',summary:'Tóm tắt',quote:'Trích dẫn',phienAm:'Phiên âm',
  analysis:'Phân tích',aiArtLabel:'Tên tranh minh họa',sourcesTable:'Bảng tham khảo',type:'Loại tư liệu',focus:'Nội dung trọng tâm',
  urbanPoster:'Poster đô thị',situation:'Thực trạng',action:'Hành động',citizenInfographic:'Infographic công dân số',rule:'Nguyên tắc',
  bannerPhoto:'Kiểu ảnh trường học',bannerCrest:'Huy hiệu trên bìa',logoSrc:'Ảnh biểu trưng',bannerPoem:'Thơ trên bìa',lines:'Các câu thơ',
  author:'Tác giả',badge:'Nhãn',mapMergerFacts:'Số liệu trên bản đồ',value:'Giá trị',sub:'Ghi chú',touchpoints:'Các điểm chạm',district:'Địa chỉ',
  mergerNote:'Thông tin sáp nhập',landmark:'Địa danh',era:'Thời kỳ',highlight:'Điểm nhấn',svgCoords:'Vị trí trên bản đồ',tunnelCoords:'Vị trí địa đạo',
  x:'Tọa độ ngang',y:'Tọa độ dọc',knowledge:'Kiến thức',modelKey:'Mô hình 3D',wardSiteUrl:'Trang web phường',videoNote:'Lời dẫn video',
  videoUrl:'Liên kết hoặc mã nhúng video',quizQuestions:'Ngân hàng câu hỏi',topic:'Chủ đề',q:'Câu hỏi',options:'Các phương án',answer:'Đáp án đúng',
  hint:'Gợi ý',hintHash:'Phân khu gợi ý',hintLabel:'Tên liên kết gợi ý',explain:'Giải thích',initialReflections:'Thư và cảm nhận',date:'Ngày đăng',
  navLabel:'Tên ngắn trên thanh điều hướng',hidden:'Tạm ẩn dải này',backgrounds:'Ảnh nền luân phiên',actions:'Các nút trên ảnh bìa',greeting:'Lời chào',
  welcomeLead:'Lời dẫn',welcomeKicker:'Dòng mở đầu',exploreTitle:'Tiêu đề',exploreLead:'Lời dẫn',introImage:'Tranh minh họa',galleryTitle:'Tiêu đề',
  galleryLead:'Lời dẫn',modelsTitle:'Tiêu đề',modelsLead:'Lời dẫn',channelsTitle:'Tiêu đề',channelsLead:'Lời dẫn',shortTitle:'Tên phụ trên đầu trang',
  links:'Tên mục trên thanh điều hướng',footerLinks:'Tên mục ở chân trang',about:'Giới thiệu ở chân trang',credits:'Ghi công',mapIntro:'Giới thiệu bản đồ',
  modelTitle:'Tiêu đề',modelLead:'Lời dẫn',behind:'Các bài hậu trường',modelMeta:'Thông tin mô hình',display:'Hiển thị',autoScroll:'Tự lướt khi không thao tác',
  interval:'Khoảng nghỉ giữa hai lần lướt (giây)',poemSize:'Cỡ chữ thơ (%)',accent:'Màu nhấn',sections:'Tiêu đề dải'
};
export const last = p => p.split('.').at(-1);
export const parent = p => p.slice(0,p.lastIndexOf('.'));
const singular = {books:'sách',media:'video',creative:'bài sáng tác',collection:'bài viết',gallery:'ảnh',homeGallery:'ảnh',quoteGroups:'nhóm',
  quotes:'trích dẫn',points:'ý',touchpoints:'điểm chạm',rows:'dòng',quizQuestions:'câu hỏi',ebookChapters:'chương',initialReflections:'cảm nhận',
  milestones:'dấu mốc',highlights:'ý',paragraphs:'đoạn',channels:'kênh',behind:'bài',intro:'đoạn',lines:'câu thơ',knowledge:'ý'};
export const relative = v => v?.startsWith('assets/')?'/'+v:v || '/assets/empty.svg';
const textareas = new Set('body lead desc intro transcript paragraphs highlights analysis quote phienAm summary excerpt poem text explain q about points knowledge kicker slogan welcomeLead'.split(' '));
const compact = new Set('id tag title category duration kind sourceLabel navLabel author authorYear'.split(' '));
export function fieldsFor(doc, path, title) {
  const value=get(doc,path), key=last(path);
  const field = `data-field="${path}" id="f-${path}" aria-describedby="err-${path}"`;
  const label=title || labels[key] || doc.site.modelMeta[key]?.name || key;
  const base=parent(path), object=get(doc,base);
  const error=`<small class="field-error" id="err-${path}"></small>`;
  const isImage = imageFields.has(key) || last(base)==='backgrounds';
  const wrap = html => `<div class="field"><label for="f-${path}">${esc(label)}</label>${html}${error}</div>`;
  const options = pairs => wrap(`<select ${field}>${pairs.map(([v,n])=>`<option value="${esc(v)}" ${v==value?'selected':''}>${esc(n)}</option>`).join('')}</select>`);
  if(key==='audioSrc') {
    const attrs='data-path="'+path+'"';
    const logo=base==='brand.logoStory';
    const hint=logo?'Bỏ bản thu để chỉ hiển thị phần chữ.':path.includes('.quotes.')?'Câu chưa có bản thu sẽ dùng giọng đọc của thiết bị.':'MP3, WAV hoặc M4A, tối đa '+(window.CHAM_WEB?4:20)+' MB.';
    return wrap(`<div class="audio-box"><div class="asset-tools">
      ${button('direct','upload',value?'Thay bản thu':'Tải âm thanh',attrs,'outlined')}
      ${button('sound','music','Thư viện',attrs)}
      ${button('clear-audio','x','Bỏ bản thu',attrs+(value?'':' hidden'),'',true)}
      </div>
      <audio aria-label="Nghe thử bản thu" controls preload="metadata" ${value?'src="'+esc(relative(value))+'"':'hidden'}></audio>
      <details class="sound-link" ${value.startsWith('https://')?'open':''}><summary>${value?'Đường dẫn âm thanh':'Hoặc dán đường dẫn'}</summary>
      <input ${field} value="${esc(value)}" type="text" aria-label="Đường dẫn âm thanh" placeholder="https://…" class="audio-url" autocomplete="off"></details>
      <small>${hint}</small></div>`);
  }
  if (isImage) return wrap(`<div class="image-line"><img src="${esc(relative(value))}" alt="" loading="lazy"><div>
    ${button('pick','images','Chọn ảnh','data-path="'+path+'"','outlined')}
    ${value?button('clear-image','x','Bỏ ảnh','data-path="'+path+'"','',true):''}</div></div>
    <input ${field} value="${esc(value)}" placeholder="Hoặc dán đường dẫn ảnh" autocomplete="off" class="image-url">`);
  if (key==='models') return `<fieldset><legend>${label}</legend>${Object.entries(doc.site.modelMeta).map(([id,m])=>`<label class="check"><input type="checkbox" data-models="${path}" value="${id}" ${value.includes(id)?'checked':''}>${esc(m.name)}</label>`).join('')}${error}</fieldset>`;
  if (Array.isArray(value)) {
    const category=key==='items'?object?.type:key;
    const noun=singular[category] || 'mục';
    const locked=fixed.has(key);
    const simple=locked || (value.length && typeof value[0]==='string');
    const header=key==='columns'?'Tiêu đề các cột':category==='media'?'Video và podcast':category==='creative'?'Bài sáng tác':category==='collection'?'Bài sưu tầm':category==='gallery'?'Thư viện ảnh':label;
    const add=locked || key==='exploreCards'?'':button('add','plus','Thêm '+noun,'data-path="'+path+'"','add-row');
    return `<section class="group" data-list="${path}"><div class="group-name"><h3>${esc(header)} <span>${value.length}</span></h3>${add}</div>
      <div class="rows">${value.map((row,i)=>{
        const pathKey=path+'.'+i, name=caption(row)||'Mục '+(i+1);
        const attrs='data-path="'+pathKey+'"';
        const moves=locked?'':`<div class="row-tools">
          ${button('up','arrow-up','Chuyển lên',attrs+(i?'':' disabled'),'',true)}
          ${button('down','arrow-down','Chuyển xuống',attrs+(i+1<value.length?'':' disabled'),'',true)}
          ${key!=='exploreCards'?button('remove','trash-2','Xóa mục',attrs,'remove',true):''}</div>`;
        if (simple) return `<div class="simple-row">${fieldsFor(doc,pathKey,(key==='options'?'Phương án ':key==='backgrounds'?'Ảnh nền ':key==='actions'?'Nút ':key==='columns'?'Cột ':'Mục ')+(i+1))}${moves}</div>`;
        const thumb='imgSrc' in row?`<img alt="" loading="lazy" src="${esc(relative(row.imgSrc))}">`:`<span class="index-number">${i+1}</span>`;
        return `<div class="record"><button type="button" data-act="edit" ${attrs} class="edit-row">${thumb}<span>${esc(name)}
         ${row.audioSrc?'<small class="has-sound">Có bản thu</small>':row.embedUrl===''&&category==='media'?'<small>Chưa có liên kết phát</small>':''}</span>${icon('pencil')}</button>${moves}</div>`;
      }).join('') || '<p class="quiet">Chưa có mục nào.</p>'}</div>${error}</section>`;
  }
  if (typeof value==='object' && value) {
    const keys=Object.keys(value).filter(k=>!internal.has(k) && !(k==='type' && path.includes('.bands.') && value.navLabel));
    const ordered = value.navLabel != null ? ['books','items','poem','work','content','ebookChapters','models','defaultModel','title','subtitle','navLabel','hidden']
      : ['title','q','name','tag','kind','embedUrl','text','audioSrc','autoPlay','body','desc','phienAm','imgSrc','author','date','url','intro','options','answer'];
    const rank=k=>ordered.includes(k)?ordered.indexOf(k):100;
    const inner=keys.sort((a,b)=>rank(a)-rank(b)).map(k=>fieldsFor(doc,path+'.'+k)).join('');
    if (value.navLabel!=null || /^\d+$/.test(key) || ['homeIntro','display','mapIntro','content','poem','work','logoStory'].includes(key)) return inner;
    return `<details class="sub"><summary>${esc(label)}</summary>${inner}</details>`;
  }
  if (typeof value==='boolean') return `<label class="check"><input ${field} type="checkbox" ${value?'checked':''}>${esc(label)}</label>${error}`;
  if (key==='answer') return options(object.options.map((s,i)=>[i,(i+1)+'. '+s]));
  if (key==='bandId') return options(doc.hocThoVan.bands.slice().filter(b=>b.type!=='ebook-intro').map(b=>[b.id,b.navLabel]));
  if (key==='modelKey' || key==='defaultModel') return options((object.models || Object.keys(doc.site.modelMeta)).map(k=>[k,doc.site.modelMeta[k].name]));
  if (key==='cls') return options([['','Thường'],['span-2','Ảnh rộng'],['tall','Ảnh cao'],['span-2 tall','Ảnh lớn']]);
  if (key==='hintHash') return options([['','Không chọn'],...Object.values(sections).slice(0,7).map(([name,,hash])=>['#'+hash,name])]);
  if (key==='accent') return wrap(`<input type="color" ${field} value="${esc(value)}">`);
  if (typeof value==='number') {
    const limits={rotationSpeed:[10,250,5],angle:[-180,180,1],tilt:[-18,38,1],magnify:[65,145,5],lighting:[30,200,5]}[key];
    if(limits) {
      const unit=['tilt','angle'].includes(key)?'°':'%';
      return `<div class="tuner"><label for="f-${path}">${label}</label><output for="f-${path}" data-unit="${unit}">${value}${unit}</output>
        <input ${field} type="range" min="${limits[0]}" max="${limits[1]}" step="${limits[2]}" value="${value}">${error}</div>`;
    }
    const range={columns:[2,5],interval:[3,30],poemSize:[90,150]}[key];
    return wrap(`<input type="number" ${field} value="${value}" ${range?'min="'+range[0]+'" max="'+range[1]+'"':'step="any"'}>`);
  }
  if (['videoUrl','embedUrl'].includes(key)) {
    return wrap(`<input type="text" ${field} placeholder="YouTube, Drive, Spotify, Vimeo, TikTok…" value="${esc(value)}">
      <div class="embed-test" data-embed="${path}">${embedTest(path,value)}</div>`);
  }
  const multiline = textareas.has(key) || textareas.has(last(base)) || (!compact.has(key) && value.length>78) || value.includes('\n');
  const rows=key==='body'?10:Math.min(8,Math.max(3,value.split('\n').length+1,Math.ceil(value.length/37)));
  return wrap(multiline ? `<textarea ${field} rows="${rows}">${esc(value)}</textarea>` :
    `<input ${field} type="text" value="${esc(value)}" autocomplete="off">`);
}
export function embedTest(path,value) {
  return !value?'':Cham.embed(value) ? button('play','play','Phát thử','data-path="'+path+'"','plain'):'<span class="invalid">Chưa nhận ra liên kết. Vui lòng kiểm tra lại.</span>';
}
