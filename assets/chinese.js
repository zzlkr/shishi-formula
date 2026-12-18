'use strict';
// Loaded lazily by the formula worker so both recognizers share the same WASM runtime.
let textSession, alphabet;
async function loadTextModel(){
  if(textSession)return;
  const [model,keys]=await Promise.all([fetch('ch_rec.onnx'),fetch('ch_keys.txt')]);
  if(!model.ok||!keys.ok)throw Error('无法读取离线文字模型。');
  const chars=(await keys.text()).replace(/^\uFEFF/,'').replace(/[\r\n]+$/,'').split(/\r?\n/);
  // In the PP-OCR CTC alphabet, index 0 is blank, the last class is space.
  alphabet=['',...chars];
  if(alphabet.at(-1)!==' ')alphabet.push(' ');
  textSession=await ort.InferenceSession.create(await model.arrayBuffer(),{
    executionProviders:['wasm'],graphOptimizationLevel:'all'
  });
}
function decodeCTC(tensor){
  const [batch,steps,classes]=tensor.dims;
  if(batch!==1||classes!==alphabet.length)throw Error('文字识别模型与字典不匹配。');
  const data=tensor.data,chars=[];
  let prev=-1;
  for(let i=0;i<steps;i++){
    const start=i*classes;
    let id=0;
    for(let j=1;j<classes;j++)if(data[start+j]>data[start+id])id=j;
    const p=data[start+id];
    if(id===0){prev=0;continue}
    // Store horizontal alignment for splitting the original image, not just the transcript.
    const item={c:alphabet[id],p,x:(i+.5)/steps};
    if(id!==prev)chars.push(item);
    else if(p>chars.at(-1).p)chars[chars.length-1]=item;
    prev=id;
  }
  return chars;
}
async function recognizeText(input){
  await loadTextModel();
  const width=input.length/(48*3);
  if(!Number.isInteger(width)||width<8||width>2048)throw Error('请缩小文字识别范围。');
  const x=new ort.Tensor('float32',input,[1,3,48,width]);
  let result;
  try{
    result=await textSession.run({[textSession.inputNames[0]]:x});
    return decodeCTC(result[textSession.outputNames[0]]);
  }finally{
    x.dispose();
    if(result)for(const t of Object.values(result))t.dispose();
  }
}
