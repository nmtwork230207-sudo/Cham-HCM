import { parseBuffer } from 'music-metadata';
import validator from 'gltf-validator';
import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { problem } from './storage.mjs';

const formats={'.wav':['audio/wav',/WAVE/i,/PCM|IEEE FLOAT/i],'.mp3':['audio/mpeg',/MPEG/i,/Layer 3/i],
  '.m4a':['audio/mp4',/M4A|mp4|isom|qt/i,/AAC|mp4a/i]};
async function recording(bytes,ext) {
  const spec=formats[ext];
  if(!spec)throw Error();
  const {format:f}=await parseBuffer(bytes,undefined,{duration:true,skipCovers:true});
  if(!spec[1].test(f.container)||!spec[2].test(f.codec)||!f.sampleRate||!f.numberOfChannels||
     !(f.duration>0)||!Number.isFinite(f.duration)||f.hasVideo||f.trackInfo?.some(s=>s.type===1))throw Error();
  return spec[0];
}
async function model(bytes,ext) {
  if(ext!=='.glb'||bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(4)!==2||
     bytes.readUInt32LE(8)!==bytes.length||bytes.readUInt32LE(12)>4*1024*1024)throw Error();
  const scene=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  if(!scene.scenes?.length||!scene.meshes?.length||scene.buffers?.length!==1||scene.buffers[0].uri!=null||
     scene.images?.some(i=>i.uri!=null||!['image/jpeg','image/png'].includes(i.mimeType))||
     scene.extensionsRequired?.some(e=>!['KHR_materials_unlit','KHR_texture_transform'].includes(e)))throw Error();
  const result=await validator.validateBytes(bytes,{format:'glb',maxIssues:10});
  if(result.issues.numErrors||!result.info?.totalVertexCount||result.info.totalTriangleCount>1000000)throw Error();
  return 'model/gltf-binary';
}
export async function putAsset(store,kind,bytes,name) {
  if(!bytes?.length||bytes.length>20*1024*1024)throw problem(413,'Chọn tệp tối đa 20 MB.');
  name=String(name).replace(/[\\/\x00-\x1f]/g,'').slice(-160);
  let mime;
  try {
    mime=await (kind==='audio'?recording:model)(bytes,extname(name).toLowerCase());
  } catch {
    throw problem(422,kind==='audio'?'Không đọc được bản thu. Chọn MP3, WAV (PCM) hoặc M4A (AAC).':
      'Chọn GLB 2.0 có hình khối và ảnh nhúng, không nén Draco hoặc Meshopt, tối đa 1 triệu tam giác.');
  }
  const row={id:randomUUID(),created:new Date().toISOString(),name,mime};
  await store.upload(row,bytes);
  return {...row,url:'/media/'+row.id};
}
