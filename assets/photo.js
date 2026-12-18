'use strict';
// Only consider narrow bands that touch the outside of the bitmap. A glyph
// inside the formula, even a tall one, is not an edge of the screenshot.
function findFrame(rows,cols) {
  const w=cols.length,h=rows.length;
  function band(lines,length,reverse){
    const limit=Math.min(10,Math.max(1,Math.floor(lines.length*.055)));
    let count=0;
    while(count<=limit && lines[reverse?lines.length-1-count:count]>=length*.985)count++;
    return count>limit?0:count;
  }
  let left=band(cols,h,false),right=band(cols,h,true);
  let top=band(rows,w,false),bottom=band(rows,w,true);
  if(!(left||right||top||bottom))return null;
  // Preserve paired bars, and don't clip tight crops where the formula
  // reaches the same height as a putative side border.
  const vertical=left+right,horizontal=top+bottom;
  if(vertical){
    const pad=Math.max(1,Math.floor(h*.02));
    if((left&&right&&!horizontal)||rows.slice(top,top+pad).some(n=>n>vertical)||
       rows.slice(h-bottom-pad,h-bottom).some(n=>n>vertical))left=right=0;
  }
  if(horizontal){
    const pad=Math.max(1,Math.floor(w*.009));
    if((top&&bottom&&!vertical&&w<h)||cols.slice(left,left+pad).some(n=>n>horizontal)||
       cols.slice(w-right-pad,w-right).some(n=>n>horizontal))top=bottom=0;
  }
  return left||right||top||bottom?{left,right,top,bottom}:null;
}
function cleanImage(image,filter=true) {
  const width=image.naturalWidth||image.width,height=image.naturalHeight||image.height;
  if(!width||!height||width*height>64000000)throw Error('图片过大或无法读取，请截取单个公式。');
  const scale=Math.min(1,3000/width,1900/height);
  const src=document.createElement('canvas');
  const w=src.width=Math.max(1,Math.round(width*scale)),h=src.height=Math.max(1,Math.round(height*scale));
  const ctx=src.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
  ctx.drawImage(image,0,0,w,h);
  const pix=ctx.getImageData(0,0,w,h),buf=pix.data;
  let min=255,max=0,dark=0;
  for(let i=0;i<buf.length;i+=4){
    const y=(buf[i]*77+buf[i+1]*150+buf[i+2]*29)>>8;
    if(y<128)dark++;
    min=Math.min(min,y);max=Math.max(max,y);buf[i]=y;
  }
  if(max-min<25)throw Error('没有找到清晰的公式，请重新截图。');
  // A light border above/below dark-mode content can invert a two-row vote.
  const neg=dark>w*h/2;
  let l=w,r=0,t=h,b=0;const cols=Array(w).fill(0),rows=Array(h).fill(0);
  for(let i=0;i<buf.length;i+=4){
    const y=255*(neg?max-buf[i]:buf[i]-min)/(max-min);buf[i]=buf[i+1]=buf[i+2]=y;
    if(y<177){const x=(i/4)%w,z=(i/4/w)|0;
      cols[x]++;rows[z]++;l=Math.min(l,x);t=Math.min(t,z);b=Math.max(b,z);r=Math.max(r,x);
    }
  }
  const frame=filter&&findFrame(rows,cols);
  if(frame){
    l=w;r=0;t=h;b=0;cols.fill(0);
    for(let y=frame.top;y<h-frame.bottom;y++)for(let x=frame.left;x<w-frame.right;x++){
      if(buf[(y*w+x)*4]<177){cols[x]++;l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
    }
    if(r-l<6||b-t<5)return cleanImage(image,false);
  }
  if(r-l<6||b-t<5)throw Error('图片中没有足够的公式内容，请重新截图。');
  ctx.putImageData(pix,0,0);return {src,w,h,l,r,t,b,cols,frame,original:frame?image:null};
}

// OCR occasionally hallucinates a bare terminal delimiter. Check only that
// case, only against image pixels. Never run this on pasted or edited TeX.
function checkTrailingBar(tex,photo){
  const tail=/(?:\\(?:big|Big|bigg|Bigg)[lrm]?\s*)?(?:[|∣]|\\(?:vert|rvert|mid))\s*$/u.exec(tex);
  if(!tail)return tex;
  const body=tex.slice(0,tail.index).trimEnd();
  if(!body||/[|∣‖∥]|\\(?:left\s*\.|right\s*$|(?:[lr]?[vV]ert|mid|parallel|[lr]?(?:angle|ceil|floor)|bra|ket)\b)|\\$/.test(body))return tex;
  const {t,b,l,r,src}=photo,height=b-t+1;
  const width=Math.min(r-l+1,Math.max(2,Math.ceil(height*.045)));
  const p=src.getContext('2d').getImageData(r-width+1,t,width,height).data;
  const required=Math.max(3,Math.ceil(height*.16));
  for(let x=0;x<width;x++){
    let run=0;
    for(let y=0;y<height;y++){
      run=p[4*(y*width+x)]<196?run+1:0;
      if(run>=required)return tex;
    }
  }
  return body;
}
// The math model sometimes emits a control space as an entire spacer
// row. Only remove that exact placeholder between two single-column rows.
function removeSpacerRow(tex){
  if(!/\\begin\s*\{array\}\s*\{\s*[clr]\s*\}/.test(tex)||
     (tex.match(/\\begin\s*\{/g)||[]).length!==1)return tex;
  return tex.replace(/\\\\(?:\s*\{\s*\\[ \t]*\}\s*\\\\)+/g,'\\\\');
}

function compactTex(source){
 const texts=[];
 const keep=value=>'\uE000'+(texts.push(value)-1)+'\uE001';
 let tex=removeSpacerRow(source.trim()).replace(/(\\(?:text|mathrm|operatorname|mbox|textrm))\s*\{([^{}]*)\}/g,(_,cmd,body)=>{
   const name=body.replace(/\s/g,'');
   if(cmd==='\\operatorname'&&/^(?:sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|sinh|cosh|tanh|ln|log|exp)$/.test(name))
     return ' \\'+name+' ';
   return keep(cmd+'{'+body.trimStart().replace(/([^\\\s])\s+$/,'$1')+'}');
 });
 // A control space is a command. Removing its space before } would
 // turn a closing group into a literal right brace. Skip paired slashes.
 tex=tex.replace(/\\\\|\\[ \t]+/g,s=>s==='\\\\'?s:keep('\\ '));
 tex=tex.replace(/\s+/g,' ').replace(/([_^])\s*/g,'$1').replace(/ *([_^])/g,'$1')
  .replace(/ *([{}()[\]]) */g,'$1').replace(/ *([/.,]) */g,'$1')
  .replace(/\\(qquad|quad)\b\s*/g,'\\$1 ').replace(/\s*\\qquad\b/g,'\n\\qquad').replace(/\\underbrace/g,'\n\\underbrace')
  .replace(/\\(begin|end)\{([^{}]+)\}/g,(_,tag,env)=>'\\'+tag+'{'+env.replace(/\s/g,'')+'}')
  .replace(/([_^])\{([A-Za-z0-9])\}/g,'$1$2')
  .replace(/\\cfrac(?=\{[^{}]+\}\{[^{}]+\})/g,'\\frac')
  .replace(/[ \t]*([=+])[ \t]*/g,' $1 ').replace(/([A-Za-z0-9)}])-\s*/g,'$1 - ').replace(/[ \t]+$/gm,'')
  .replace(/([A-Za-z0-9}])\\(neq|equiv|leq|geq|approx|quad|sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|sinh|cosh|tanh|ln|log|exp)\b/g,'$1 \\$2')
  .replace(/(^|= )- +(?=[a-zA-Z\\])/g,'$1-')
  .replace(/\uE000(\d+)\uE001/g,(_,i)=>texts[+i]).trim();
 // The recognizer can pad a delimited matrix with an empty overset
 // and scripts containing only TeX spaces. Keep every visible label.
 const pad=tex.match(/^\\(?:over|under)set\{(?:\\ )+\}\{(.*?)\}(?:[_^]\{(?:\\ )+(?:[_^]\{(?:\\ )+\})?\})*$/s);
 if(pad&&/^\\left.\s*\\begin\{matrix\}.*\\end\{matrix\}\s*\\right.$/s.test(pad[1]))return pad[1];
 return tex;
}

function alignedEquations(lines,system=null){
  if(lines.length<2)return null;
  const parts=[];
  for(const value of lines){
    // Only align an equality at the outer level. Reject any ambiguous
    // crop and let the full-image recognizer see all of the structure.
    if(/\\\\|\\(?:begin|end|left|right)\b|[&%]/.test(value))return null;
    let depth=0,eq=-1;
    for(let i=0;i<value.length;i++){
      if(value[i]==='\\'){i++;continue}
      if(value[i]==='{')depth++;
      if(value[i]==='}'&&--depth<0)return null;
      if(value[i]==='='&&!depth&&eq<0)eq=i;
    }
    if(depth||eq<=0||!value.slice(eq+1).trim())return null;
    if(system&&/\\(?:boxed|[lr]brace)\b|\\[{}]/.test(value))return null;
    parts.push(system?.flush?'&'+value:value.slice(0,eq).trimEnd()+' &= '+value.slice(eq+1).trimStart());
  }
  const body='\\begin{aligned}\n'+parts.join(' \\\\\n')+'\n\\end{aligned}';
  if(!system)return body;
  const group=system.braced?'\\left\\{'+body+'\\right.':body;
  return system.boxed?'\\boxed{'+group+'}':group;
}

function tensors(photo,mode='auto',pad=0.065) {
  const {src,w,h,l,r,t,b,cols}=photo,ht=b-t+1;
  let rects=[[l,r,t,b]];
  if(mode==='raw')rects=[[0,w-1,0,h-1]];
  if(mode==='auto'&&(r-l)>ht*3.8){
    const spans=[];let start=l;
    for(let x=l;x<=r;x++){
      if(cols[x])continue;
      let x0=x;while(x<=r&&!cols[x])x++;
      if(x-x0>Math.max(12,ht*.31)&&x0-start>ht*1.12&&r-x>ht*1.1){spans.push([start,x0-1]);start=x;}
    }
    spans.push([start,r]);
    if(spans.length>1&&spans.length<=4){
      const data=src.getContext('2d').getImageData(0,0,w,h).data;
      rects=spans.map(([a,z])=>{
        let top=b,bottom=t;
        for(let x=a;x<=z;x++)for(let y=t;y<=b;y++)if(data[(x+w*y)*4]<177){top=Math.min(top,y);bottom=Math.max(y,bottom);}
        return [a,z,top,bottom];
      })
    }
  }
  return rects.map(([a,z,top,bottom])=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=384;
    const c=canvas.getContext('2d',{willReadFrequently:true});
    c.fillStyle='#fff';c.fillRect(0,0,384,384);
    c.imageSmoothingQuality='high';
    const dx=z-a+1,dy=bottom-top+1;
    const margin=mode==='raw'?0:Math.max(2,dy*pad);
    const x=384*margin/(dx+margin*2),y=384*margin/(dy+margin*2);
    c.drawImage(src,a,top,dx,dy,x,y,384-2*x,384-2*y);
    const data=c.getImageData(0,0,384,384).data,n=384*384;
    const input=new Float32Array(3*n);
    for(let i=0;i<n;i++) input[i]=input[i+n]=input[i+2*n]=data[i*4]/127.5-1;
    return input;
  })
}
