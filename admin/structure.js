export const sections = {
  home:['Trang chủ','house','home'],
  loiBac:['Lời Bác sáng đời ta','book-open','loi-bac'],
  hocThoVan:['Học thơ văn Bác Hồ','feather','hoc-tho-van'],
  tuHaoTphcm:['Tự hào Thành phố Bác','landmark','tu-hao-tphcm'],
  khongGianTruongEm:['Không gian trường em','graduation-cap','khong-gian-truong-em'],
  map:['Điểm chạm thành phố','map-pinned','ban-do-diem-cham'],
  connect:['Kết nối và gửi bài','mail','ket-noi'],
  studio:['Mô hình 3D','box','home'],
  site:['Giao diện và menu','settings-2','home']
};

const group = (name,anchor,...paths)=>({name,anchor,paths});
const special = {
  home:[
    group('Bìa trang chủ','home-opening-stage','brand.name','brand.kicker','brand.slogan','brand.poem','site.home.logoSrc','site.home.backgrounds','site.home.actions'),
    group('Biểu trưng và thuyết minh','home-opening-stage','brand.logoStory'),
    group('Lời chào','home-opening-stage','site.home.welcomeKicker','site.home.greeting','site.home.welcomeLead'),
    group('Khám phá các phân khu','home-explore-section','exploreCards','site.home.exploreTitle','site.home.exploreLead'),
    group('Lời ngỏ và giá trị CHẠM','home-intro','homeIntro','site.home.introImage'),
    group('Thư viện di sản','home-gallery','homeGallery','site.home.galleryTitle','site.home.galleryLead'),
    group('Mô hình 3D','home-models','site.home.modelsTitle','site.home.modelsLead','site.home.models','site.home.defaultModel'),
    group('Các kênh kết nối','home-channels','channels','site.home.channelsTitle','site.home.channelsLead')
  ],
  map:[
    group('Ảnh bìa và tiêu đề','','site.map.title','site.map.subtitle','site.map.heroBg'),
    group('Giới thiệu','map-intro','mapIntro'),
    group('Các điểm chạm','hcmc-map-mount','touchpoints'),
    group('Mô hình di tích','map-3d-preview-wrap','site.map.modelTitle','site.map.modelLead','site.map.models','site.map.defaultModel')
  ],
  site:[
    group('Màu sắc, cỡ thơ và tự lướt','hv-d3','site.display'),
    group('Thanh điều hướng','','site.nav.shortTitle','site.nav.links','brand.subtitle'),
    group('Chân trang','site-footer','site.nav.about','site.nav.footerLinks','site.nav.credits','channels')
  ]
};
export function groups(data,key) {
  if(key==='studio')return Object.entries(data.site.modelMeta).map(([id,m])=>group(m.name||'Chưa đặt tên',id,'site.modelMeta.'+id));
  if (special[key]) return special[key];
  if (key==='connect') {
    const base='site.connect';
    const parts=[base+'.intro','initialReflections','quizQuestions',null,base+'.behind'];
    return [group('Ảnh bìa và tiêu đề','',base+'.title',base+'.subtitle',base+'.heroBg'),
      ...data.site.connect.sections.map((s,i)=>({...group('Dải '+(i+1)+' · '+['Giới thiệu','Cảm nhận','Trò chơi trí tuệ','Gửi bài','Hậu trường'][i], s.id,
      ...[parts[i],base+'.sections.'+i].filter(Boolean)),hidden:s.hidden}))];
  }
  return [
    group('Ảnh bìa và tiêu đề','',...[key+'.title',key+'.subtitle',key+'.heroBg',key+'.bannerCrest',key+'.bannerPoem',key+'.bannerPhoto'].filter(p=>get(data,p)!=null)),
    ...data[key].bands.map((b,i)=>({...group('Dải '+(i+1)+' · '+(b.navLabel||b.title), b.id, key+'.bands.'+i),band:b,hidden:b.hidden}))
  ];
}
export const get = (doc,path)=>path.split('.').reduce((o,k)=>o?.[k],doc);
export function put(doc,path,value) {
  const parts=path.split('.');
  const key=parts.pop();
  const parent=parts.length ? get(doc,parts.join('.')) : doc;
  parent[key]=value;
}
export const caption = item => typeof item==='string' ? item : item.title || item.name || item.q || item.label || item.author || item.text || item.source || item.place || item.rule || 'Chưa đặt tên';
export const fixed = new Set(['links','footerLinks','actions','backgrounds','options','columns','credits']);
export const internal = new Set(['id','color','coords','hasWardSite','pending']);
export const imageFields = new Set(['imgSrc','heroBg','introImage','logoSrc']);
export const kinds = {
  media:['Video hoặc podcast','video'], creative:['Bài sáng tác','feather'], collection:['Bài sưu tầm','file-text'],gallery:['Ảnh','image'],books:['Sách','book-open']
};
export function destinations(doc) {
  return Object.keys(Cham.sections).flatMap(key=>doc[key].bands.flatMap((b,i)=>{
    const type=b.books?'books':b.type;
    return kinds[type]?[{key,type,idx:i+1,band:b, path:key+'.bands.'+i+'.'+(b.books?'books':'items')}]:[];
  }));
}
export function emptyItem(pattern) {
  if (typeof pattern==='string') return '';
  if (typeof pattern==='boolean') return false;
  if (typeof pattern==='number') return 0;
  if (Array.isArray(pattern)) return [];
  const next={};
  for(const [k,v] of Object.entries(pattern)) {
    next[k] = k==='id' ? crypto.randomUUID() : k==='options'?['','','','']:['modelKey','svgCoords','coords','bandId','color'].includes(k)?structuredClone(v):emptyItem(v);
  }
  return next;
}
