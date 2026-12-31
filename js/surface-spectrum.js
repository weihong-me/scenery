// Small closed wavelet patch. The GPU job runs once, never on the rendering
// thread per frame. Low/mid frequency gravity waves remain continuous in GLSL.
// Both analytic derivatives are stored for each of two independently moving bands.
const side=256,count=48;
export function modes(){
  let key=237421;
  const rand=()=>((key=Math.imul(1664525,key)+1013904223>>>0)/4294967296);
  const terms=[];
  for(let k=0;k<count;k++){
    const a=(k<24?-.36:1.03)+.98*(rand()+rand()-1);
    const f=(k<24?5:22)+rand()*(k<24?16:37);
    const x=Math.round(f*Math.cos(a)),y=Math.round(f*Math.sin(a));
    terms.push(x,y,2*Math.PI*rand(),(.13+.12*rand())/Math.hypot(x,y));
  }
  return Float32Array.from(terms);
}
export function synthesize(terms=modes()){
  const out=new Uint8Array(side*side*4);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++)for(let b=0;b<2;b++){
    let x=0,y=0;
    for(let k=b*96;k<b*96+96;k+=4){
      const c=Math.cos((i*terms[k]+j*terms[k+1])*(2*Math.PI/side)+terms[k+2])*terms[k+3];
      x+=terms[k]*c;y+=terms[k+1]*c;
    }
    const p=4*(j*side+i)+2*b;
    out[p]=Math.min(255,Math.max(0,Math.round(127.5+x*62)));
    out[p+1]=Math.min(255,Math.max(0,Math.round(127.5+y*62)));
  }
  return out;
}
const kernel=`
@group(0) @binding(0) var<storage,read> spectrum: array<vec4<f32>>;
@group(0) @binding(1) var<storage,read_write> packed: array<u32>;
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) p:vec3<u32>){
  let q=vec2<f32>(p.xy)*(6.28318530718/256.);
  var s=vec4<f32>(0.);
  for(var i=0u;i<24u;i++){
    let a=spectrum[i];let b=spectrum[i+24u];
    s+=vec4<f32>(a.xy*a.w*cos(dot(a.xy,q)+a.z),b.xy*b.w*cos(dot(b.xy,q)+b.z));
  }
  packed[p.y*256u+p.x]=pack4x8unorm(.5+s*(62./255.));
}`;
async function compute(){
  const adapter=await navigator.gpu?.requestAdapter();
  if(!adapter||adapter.info?.isFallbackAdapter)throw Error('No hardware WebGPU');
  const device=await adapter.requestDevice();
  try{
    const data=modes(),size=side*side*4;
    const source=device.createBuffer({size:data.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
    const dst=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
    const host=device.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    device.queue.writeBuffer(source,0,data);
    const program=await device.createComputePipelineAsync({layout:'auto',compute:{module:device.createShaderModule({code:kernel}),entryPoint:'main'}});
    const group=device.createBindGroup({layout:program.getBindGroupLayout(0),entries:[source,dst].map((buffer,binding)=>({binding,resource:{buffer}}))});
    const enc=device.createCommandEncoder(),pass=enc.beginComputePass();
    pass.setPipeline(program);pass.setBindGroup(0,group);pass.dispatchWorkgroups(side/8,side/8);pass.end();
    enc.copyBufferToBuffer(dst,0,host,0,size);
    device.queue.submit([enc.finish()]);
    await host.mapAsync(GPUMapMode.READ);
    const buf=new Uint8Array(host.getMappedRange()).slice();
    host.unmap();
    if(!buf.some(x=>x>144))throw Error('Empty surface');
    return {buf,backend:'webgpu'};
  }finally{device.destroy()}
}
let job;
export function surfaceSpectrum(){
  return job??=compute().catch(()=>({buf:synthesize(),backend:'cpu'}));
}
