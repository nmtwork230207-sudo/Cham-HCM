// Minimal self-contained GLB for the upload and WebGL tests.
export function triangle() {
  const bin=Buffer.from(new Float32Array([-1,-1,0,1,-1,0,0,1,0]).buffer);
  const json=JSON.stringify({asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
    meshes:[{primitives:[{attributes:{POSITION:0}}]}],buffers:[{byteLength:bin.length}],
    bufferViews:[{buffer:0,byteLength:bin.length,target:34962}],
    accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[-1,-1,0],max:[1,1,0]}]});
  const chunk=Buffer.from(json.padEnd(Math.ceil(json.length/4)*4,' '));
  const word=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b;};
  return Buffer.concat([Buffer.from('glTF'),word(2),word(28+bin.length+chunk.length),word(chunk.length),
    Buffer.from('JSON'),chunk,word(bin.length),Buffer.from('BIN\0'),bin]);
}
