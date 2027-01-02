import { readFile, copyFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const out='assets/vendor';
await mkdir(out+'/files',{recursive:true});
let css='';
for (const [pkg,list] of [['@fontsource/be-vietnam-pro',['400','500','600','700']],['@fontsource-variable/newsreader',['wght','wght-italic']]]) {
  const dir=join('node_modules',pkg);
  await copyFile(join(dir,'LICENSE'),join(out,pkg.split('/').at(-1)+'-OFL.txt'));
  for (const file of list) {
    const source=(await readFile(join(dir,file+'.css'),'utf8')).replaceAll('Newsreader Variable','Newsreader');
    for (const [,path] of source.matchAll(/url\(\.\/(files\/[\w-]+\.woff2)\)/g)) await copyFile(join(dir,path),join(out,path));
    css+=source+'\n';
  }
}
await writeFile(out+'/fonts.css',css);
await copyFile('node_modules/three/build/three.min.js',out+'/three.min.js');
await copyFile('node_modules/three/examples/js/loaders/GLTFLoader.js',out+'/GLTFLoader.js');
await copyFile('node_modules/three/LICENSE',out+'/three-license.txt');
await copyFile('node_modules/lucide-static/LICENSE',out+'/lucide-license.txt');
await mkdir('admin',{recursive:true});
await copyFile('supabase/schema.sql','admin/cham-schema.sql');
const icons = {};
const names = 'box plus minus house library-big book-open feather landmark graduation-cap map-pinned mail inbox images history settings-2 undo-2 redo-2 external-link log-out eye eye-off monitor smartphone expand shrink save send check chevron-down chevron-right chevron-left arrow-up arrow-down arrow-left arrow-right x search upload image image-off link-2 pencil trash-2 copy rotate-ccw archive download menu circle-check circle-alert loader-circle lock-keyhole square-pen file-text video folder-open music mic presentation scan-line grip-vertical panel-left-close panel-left-open type zoom-in zoom-out grid-2x2 list-filter play pause files panel-right-open book-marked circle-help clock-3 cloud-check maximize-2 refresh-cw bold italic list list-ordered quote text-cursor heading'.split(' ');
for (const name of names) {
  const source=await readFile('node_modules/lucide-static/icons/'+name+'.svg','utf8');
  icons[name]=source.slice(source.indexOf('>',source.indexOf('<svg'))+1,source.indexOf('</svg>')).trim().replace(/\s+/g,' ');
}
await writeFile('admin/icons.js','// Lucide, ISC license in assets/vendor/lucide-license.txt\nwindow.ICONS='+JSON.stringify(icons)+';\n');
