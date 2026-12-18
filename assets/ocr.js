'use strict';
importScripts('./ort.wasm.min.js');
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL('.', self.location.href).href;
ort.env.logLevel='error';
let enc,dec,tokens;
async function load(){
  if(enc && dec && tokens)return;
  const model=async name=> {
    const resp=await fetch(name==='encoder' ? 'encoder_model.onnx' : 'decoder_model_merged.onnx');
    if(!resp.ok)throw Error('无法读取模型');
    return ort.InferenceSession.create(await resp.arrayBuffer(),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
  };
  tokens=await (await fetch('vocab.json')).json();
  enc=await model('encoder');dec=await model('decoder');
}
function decode(ids){
  const table=[];let j=256;
  for(let i=0;i<256;i++) table[i<33||(i>=127&&i<=160)||i===173?j++:i]=i;
  const st=ids.map(i=>i<5?'':tokens[i]).join('');
  return new TextDecoder().decode(Uint8Array.from(st,c=>table[c.charCodeAt(0)]));
}
async function recognize(input,part,total){
  const img=new ort.Tensor('float32',input,[1,3,384,384]);
  const states=(await enc.run({[enc.inputNames[0]]:img}))[enc.outputNames[0]];
  img.dispose();
  const ids=[1], v=tokens.length;
  let conf=0;
  const feed={
    input_ids:new ort.Tensor('int64',new BigInt64Array([1n]),[1,1]),
    encoder_hidden_states:states,
    use_cache_branch:new ort.Tensor('bool',new Uint8Array([0]),[1])
  };
  const update=dec.outputNames.filter(n=>!n.includes('.encoder.'));
  for(const name of dec.inputNames){
    if(name.startsWith('past_key_values.'))
      feed[name]=new ort.Tensor('float32',new Float32Array(0),[1,8,0,32]);
  }
  try { for(let k=0;k<400;k++){
    const out=await dec.run(feed,k===0?dec.outputNames:update);
    const logits=out.logits;
    for(const name in out){
      if(!name.startsWith('present.'))continue;
      const key=name.replace('present.','past_key_values.');
      feed[key].dispose();
      feed[key]=out[name];
    }
    const data=logits.data, st=data.length-v;
    let best=0,b=-Infinity,b2=-Infinity;
    for(let i=0;i<v;i++){const n=data[st+i];if(n>b){b2=b;b=n;best=i}else if(n>b2)b2=n;}
    logits.dispose();conf+=b-b2;
    if(best===2)break;
    ids.push(best);
    feed.input_ids.data[0]=BigInt(best);
    feed.use_cache_branch.data[0]=1;
    if(k%8===0)postMessage({step:k,part,total});
    if(k>54 && k%4===0){
      for(let n=2;n<=Math.min(30,k/6);n++){
        let rep=true;
        for(let i=0;i<5*n;i++){if(ids[k+1-i]!==ids[k+1-i-n]){rep=false;break;}}
        if(rep)throw Object.assign(Error('公式模型反复读到同一段，请尝试分段识别或重新框选公式。'),{code:'repeat'});
      }
    }
    if(k===399)throw Error('公式过长，请分段截图。');
  }} finally {
    for (const t of Object.values(feed)) t.dispose();
  }
  return {tex:decode(ids).trim(),confidence:conf/ids.length};
}
onmessage=async ev=>{
  try{
    if(ev.data.kind==='text'){
      if(typeof recognizeText==='undefined')importScripts('./chinese.js');
      const lines=[];
      for(const x of ev.data.inputs)lines.push(await recognizeText(x));
      postMessage({lines});
      return;
    }
    await load();
    const list=ev.data.inputs, result=[];
    for(let i=0;i<list.length;i++){
      try{result.push(await recognize(list[i],i+1,list.length))}
      catch(e){
        if(!ev.data.partial)throw e;
        result.push({tex:'',failed:true});
      }
    }
    postMessage({result});
  }catch(e){postMessage({error:String(e.message||e),code:e.code})}
};
