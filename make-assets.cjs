const fs=require('node:fs');
const path=require('node:path');
const out=path.resolve(process.argv[2] || '.build/generated');
fs.mkdirSync(out,{recursive:true});
const licenseFiles=[
  'Pix2Text.txt', 'Pix2Text-Cache.txt', 'PaddleOCR.txt', 'ONNXRuntime.txt', 'MathJax.txt',
  'tex2typst.txt', 'fflate.txt', 'WebView2.txt', 'WebView2-NOTICE.txt',
  'ONNXRuntime-ThirdPartyNotices.txt'
];
const licenses=licenseFiles.map(s=>s+'\n\n'+fs.readFileSync(path.join(__dirname,'licenses',s),'utf8')).join('\n\n--------------------------------\n\n');
fs.writeFileSync(path.join(out,'licenses.txt'),[
'拾式 Shishi · 第三方组件与致谢 / Credits and third-party notices',
'',
'感谢 BreezeDeus 训练并发布 Pix2Text MFR 1.5，也感谢 Strange Lab 提供带缓存的 ONNX 解码器。',
'Shishi uses the Pix2Text MFR 1.5 encoder and tokenizer from BreezeDeus and the cached ONNX decoder exported by Strange Lab. Both model distributions use the MIT License.',
'',
'感谢 PaddleOCR 提供中文 PP-OCRv4 识别模型，感谢 RapidOCR 提供 ONNX 转换和内嵌字符表。',
'Chinese PP-OCRv4 recognition model © Baidu and the applicable PaddleOCR rights holders. ONNX conversion by the RapidOCR authors. Apache License 2.0 (PaddleOCR.txt).',
'The ONNX model is unchanged. Its character metadata is also embedded separately for decoding.',
'https://github.com/PaddlePaddle/PaddleOCR',
'https://huggingface.co/SWHL/RapidOCR/blob/main/PP-OCRv4/ch_PP-OCRv4_rec_infer.onnx',
'https://github.com/RapidAI/RapidOCR/blob/main/python/MODEL_LICENSES.md',
'',
'MathJax 3.2.2   https://github.com/mathjax/MathJax',
'BreezeDeus · Pix2Text MFR 1.5   https://huggingface.co/breezedeus/pix2text-mfr-1.5',
'Strange Lab Cached Decoder   https://huggingface.co/strangelab/pix2text-mfr-1.5-onnx-cache',
'ONNX Runtime Web 1.22.0   https://github.com/microsoft/onnxruntime',
'tex2typst 0.6.2   https://github.com/qwinsi/tex2typst',
'fflate 0.8.2   https://github.com/101arrowz/fflate',
'Microsoft WebView2 SDK 1.0.3405.78   https://www.nuget.org/packages/Microsoft.Web.WebView2/',
'',licenses].join('\n'));
const deflate=require('zlib').deflateSync;
const crc32=require('zlib').crc32;
function chunk(key,b){
 const out=Buffer.alloc(12+b.length);
 out.writeUInt32BE(b.length);out.write(key,4);b.copy(out,8);
 out.writeUInt32BE(crc32(out.subarray(4,-4)),out.length-4);return out;
}
function png(n){
 let data=Buffer.alloc(n*(1+n*4));let off=0;
 for(let row=0;row<n;row++){
  data[off++]=0;
  for(let col=0;col<n;col++){
   let sums=[0,0,0],cnt=0;
   for(let i=0;i<6;i++)for(let j=0;j<6;j++){
    const x=(col+(i+.5)/6)*44/n,y=(row+(j+.5)/6)*44/n;
    if(Math.hypot(Math.max(0,Math.abs(x-22)-10),Math.max(0,Math.abs(y-22)-10))>12)continue;
    let rgba=[6,108,104];
    if(Math.hypot(x-31,y-22)<3.4)rgba=[174,232,169];
    const dy=Math.abs(y-22),t=Math.max(0,Math.min(1,((22-x)*9+dy*10)/181));
    if(Math.hypot(Math.max(0,13-x,x-31),dy-10)<1.8||Math.hypot(x-22+t*9,dy-10*t)<1.8)rgba=[255,255,255];
    rgba.forEach((d,k)=>sums[k]+=d);cnt++;
   }
   for(let s of sums)data[off++]=Math.round(s/(cnt||1));data[off++]=Math.round(255*cnt/36);
  }
 }
 let ih=Buffer.alloc(13);ih.writeUInt32BE(n);ih.writeUInt32BE(n,4);ih[8]=8;ih[9]=6;
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',ih),chunk('IDAT',deflate(data)),chunk('IEND',Buffer.alloc(0))]);
}
const sizes=[16,24,32,48,64,128,256],head=Buffer.alloc(6+sizes.length*16);
head[2]=1;head[4]=sizes.length;let start=head.length;
const blobs=sizes.map((n,i)=>{let p=png(n),o=6+i*16;head[o]=head[o+1]=n;head[o+4]=1;head[o+6]=32;head.writeUInt32LE(p.length,o+8);head.writeUInt32LE(start,o+12);start+=p.length;return p});
fs.writeFileSync(path.join(out,'app.ico'),Buffer.concat([head,...blobs]));
