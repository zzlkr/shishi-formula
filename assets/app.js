'use strict';
const $=id=>document.getElementById(id),alpha=$('input'),beta=$('output'),kind=$('inputType'),format=$('style'),native=window.chrome?.webview;
const paths={
 grid:'M3 4h18v16H3z M3 10h18M3 15h18M10 4v16',
 scan:'M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4M3 12h18',
 paste:'M9 5H6a2 2 0 0 0-2 2v13h16V7a2 2 0 0 0-2-2h-3M9 3h6v4H9zM8 12h8m-8 4h6',
 folder:'M3 18V6c0-1 1-2 2-2h5l2 3h7c1 0 2 1 2 2v1H6L3 19h16l3-9',
 shield:'M12 3 4 6v5c0 5 4 8 8 10 4-2 8-5 8-10V6z M8.5 12l2.5 2.5 4.5-5',
 history:'M3 4v6h6M3.5 10A9 9 0 1 1 4 16 M12 7v5l3 2',
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M9.5 9a2.6 2.6 0 1 1 4 2.3C12 12.2 12 12.5 12 14M12 17h.01',
 down:'M6 9l6 6 6-6',minus:'M5 12h14',plus:'M5 12h14M12 5v14',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',copy:'M8 8h12v13H8zM4 16H3V3h12v1',
 pic:'M3 4h18v16H3z M3 17l5-5 4 4 4-5 5 5M11 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0',
 close:'M6 6l12 12M6 18 18 6',back:'M20 5v6c0 3-2 4-5 4H4m5-5-5 5 5 5',
 math:'M5 17h3l3-13h4M4 9h9M14 14l6 6m0-6-6 6',
 undo:'M4 5v6h6M4 11q3-5 9-5c9 0 9 12 2 12H9',
 trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7'
};
function icon(id){return '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>'}
document.querySelectorAll('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
const examples={
 '一元二次方程':String.raw`x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}`,
 '傅里叶级数':String.raw`f(x) = \frac{a_0}{2} +
\sum_{n=1}^{\infty} \left(
a_n \cos(nx) + b_n \sin(nx)
\right)`,
 '下大括号':String.raw`\underbrace{a + a + \cdots + a}_{n\text{ 次}} = n a`,
 '高斯积分':String.raw`\int_{-\infty}^{+\infty} e^{-x^2}\,\mathrm{d}x = \sqrt{\pi}`,
 '二维旋转矩阵':String.raw`R(\theta) = \begin{bmatrix}
\cos\theta & -\sin\theta \\
\sin\theta & \cos\theta
\end{bmatrix}`,
 '分段函数':String.raw`|x| = \begin{cases}
x, & x\ge 0 \\
-x, & x<0
\end{cases}`,
 '泰勒展开':String.raw`e^x = \sum_{n=0}^{\infty} \frac{x^n}{n!}
= 1+x+\frac{x^2}{2!}+\cdots`
};
const names={tex:'LaTeX',md:'Markdown',mml:'MathML',word:'Word',omml:'OMML',asc:'AsciiMath',typ:'Typst',text:'纯文本'};
const enc=new TextEncoder(),dec=new TextDecoder();
let model=null, job=null,worker=null, timeout=null,current='tex',zoom=1,tipTimer,docIsExample=true,undo=[],recents=[],selected={tex:'raw',md:'block',word:'linear'},photo=null,ready=false,updateTimer,backTimer,last=null;
const options={tex:[['raw','纯公式'],['disp','独立公式 \\[ \\]'],['inline','行内公式 \\( \\)'],['equation','编号 equation']],md:[['block','独立公式 $$'],['inline','行内公式 $']],word:[['linear','UnicodeMath'],['omml','OMML 源码']]};
const extensions={tex:'tex',word:'docx',md:'md',mml:'mml',asc:'txt',typ:'typ',text:'txt'};
function toast(msg){clearTimeout(tipTimer);$('toast').textContent=msg;$('toast').hidden=false;tipTimer=setTimeout(()=>$('toast').hidden=true,3100)}
function send(type,value=''){if(native)native.postMessage(type+'|'+value)}
function button(id,fn){$(id).addEventListener('click',fn)}
function optButton(text,doit){const b=document.createElement('button');b.textContent=text;b.onclick=doit;return b}
function popup(anchor,items){
 const menu=$('menu');
 if(!menu.hidden&&menu.owner===anchor){menu.hidden=true;return}
 menu.owner=anchor;menu.replaceChildren();
 for(const [name,fn,active] of items){
   const b=optButton(name,()=>{menu.hidden=true;anchor.focus();fn()});b.classList.toggle('selected',!!active);menu.appendChild(b);
 }
 menu.hidden=false;
 const r=anchor.getBoundingClientRect();
 menu.style.left=Math.min(Math.max(r.left,10),window.innerWidth-menu.offsetWidth-12)+'px';
 menu.style.top=(r.bottom+menu.offsetHeight+8>innerHeight?Math.max(5,r.top-menu.offsetHeight-5):r.bottom+5)+'px';
 menu.firstChild.focus({preventScroll:true});
}
window.addEventListener('pointerdown',e=>{const m=$('menu');if(!m.contains(e.target)&&!m.owner?.contains(e.target))m.hidden=true});
window.addEventListener('resize',()=>{$('menu').hidden=true;fit()});
function dialog(title){$('dialogtitle').textContent=title;$('content').replaceChildren();if(!$('dialog').open)$('dialog').showModal();return $('content')}
button('dismiss',()=>$('dialog').close());
$('dialog').addEventListener('click',e=>{if(e.target===$('dialog'))$('dialog').close()});
function snapshot(){
 if(!alpha.value.trim())return null;
 return {s:alpha.value,k:kind.value,example:docIsExample,grid:photo?.grid,marks:photo?.grid&&[...photo.grid.review]};
}
function remember(){
 let a=snapshot();if(!a)return;
 if(undo.at(-1)?.s!==a.s){undo.push(a);if(undo.length>25)undo.shift()}
 if(!a.example&&model&&model.raw===a.s){recents=[a,...recents.filter(x=>x.s!==a.s)].slice(0,20)}
 $('undo').disabled=!undo.length
}
function fill(s,k='auto',example=false,keepPhoto=false,store=true){
 if(store)remember();if(job)stopJob();clearTimeout(backTimer);
 if(!keepPhoto)forgetPhoto();
 docIsExample=example;alpha.value=s;kind.value=k;alpha.scrollTop=0;alpha.setSelectionRange(0,0);
 zoom=1;render();
}
function unpack(source){
 let s=source.trim().replace(/^\uFEFF/,'');
 s=s.replace(/^```(?:math|latex|tex|markdown)?\s*([\s\S]*?)\s*```$/i,'$1');
 for(let [a,b] of [['$$','$$'],['$','$'],['\\[','\\]'],['\\(','\\)']])
 if(s.startsWith(a)&&s.endsWith(b)&&s.length>=a.length+b.length)s=s.slice(a.length,-b.length).trim();
 return s.replace(/^\\begin\{equation\*?\}([\s\S]*)\\end\{equation\*?\}$/,'$1').trim();
}
// A whole-formula frame in Typst is markup surrounding the math expression.
// Only unwrap our explicit text template. No Typst code is executed.
const typFrame='#box(stroke: 0.6pt, inset: 4pt)[';
function importTypst(s){
 const tag=s.startsWith(typFrame)&&s.match(/\]#h\(2em\)(\(\d{1,5}(?:[.-]\d{1,5}){0,3}[a-zA-Z]?\))$/);
 if(tag)s=s.slice(0,tag.index+1);
 const hasFrame=s.startsWith(typFrame)&&s.endsWith(']');
 const body=hasFrame?s.slice(typFrame.length,-1).trim():s;
 const value=typst2tex(unpack(body).replaceAll('\\/','∕')).replaceAll('∕','/');
 return hasFrame?'\\boxed{'+value+'}'+(tag?'\\qquad '+tag[1]:''):value;
}
function exportTypst(tex){
 let s=tex.trim().replace(/\\cfrac\b(?:\s*\[[lr]\])?/g,'\\frac').replace(/\\bm\b/g,'\\boldsymbol');
 const outer=s.match(/^\\boxed\s*\{/);
 let boxed=false,number='';
 if(outer){
  let depth=1;
  for(let i=outer[0].length;i<s.length;i++){
    if(s[i]==='\\'){i++;continue}
    if(s[i]==='{')depth++;
    else if(s[i]==='}'&&--depth===0){
      const tag=s.slice(i+1).match(/^\s*\\qquad\s*(\(\d{1,5}(?:[.-]\d{1,5}){0,3}[a-zA-Z]?\))$/);
      if(tag){number='#h(2em)'+tag[1];s=s.slice(0,i+1)}
      boxed=i===s.length-1;break
    }
  }
  if(boxed)s=s.slice(outer[0].length,-1);
 }
 // Typst's cases has its own extensible left brace. Keep nested arrays
 // with the general converter, and drop empty leading alignment columns.
 const system=s.match(/^\\left\s*\\\{\s*\\begin\{aligned\}([\s\S]*?)\\end\{aligned\}\s*\\right\s*\.$/);
 if(system&&!/\\(?:begin|end)\b/.test(system[1])){
   const rows=system[1].split('\\\\');
   const body=rows.every(row=>/^\s*&/.test(row))?rows.map(row=>row.replace(/^\s*&/,'')).join('\\\\'):system[1];
   s='\\begin{cases}'+body+'\\end{cases}';
 }
 const code='$ '+tex2typst(s).trim()+' $';
 return boxed?typFrame+code+']'+number:code;
}
function convert(raw,mode){
 const s=raw.trim();
 if(s.length>60000)throw Error('请选择单条公式，文本长度不能超过 60,000 个字符。');
 if(mode==='auto')mode=/^<\??[a-z]/i.test(s)&&/<(?:m:)?oMath/i.test(s)?'omml':/^<(?:\?xml|(?:[\w.-]+:)?m(?:ath|row|frac|sub|sup|sqrt)\b)/i.test(s)?'mml':/^\$|^```/.test(s)?'md':!s.includes('\\')&&/[√∑∏∫²³⁴₁₂₃▒⏟]/u.test(s)?'word':'tex';
 let tex;
 switch(mode){
  case 'mml':case 'omml':tex=MathImport.toTex(s);break;
  case 'asc':tex=MathImport.toTex(MathJax.asciimath2mml(s.replace(/^`|`$/g,'')));break;
  case 'typ':tex=importTypst(s);break;
  case 'word':tex=LinearInput.toTex(s);break;
  default:tex=unpack(s);
 }
 if(!tex.trim())throw Error('请输入公式内容。');
 if(tex.length>14000)throw Error('只支持单条公式，请拆分内容。');
 if(/\\(?:require|href|url|includegraphics|html\w*|style|class|cssId|def|newcommand|renewcommand|let|gdef|unicode)\b/.test(tex))throw Error('请使用普通数学表达式，移除链接、外部资源或自定义命令。');
 MathJax.texReset();
 const mml=MathJax.tex2mml(tex,{display:true});
 if(/<merror\b/.test(mml))throw Error('请检查命令及括号是否匹配。');
 MathJax.texReset();
 // Keep adjacent extensible brace glyphs apart in the SVG preview.
 const view=tex.replace(/(\\(?:under|over)brace\s*\{.*?\}\s*[_^]\s*\{.*?\})\s*(?=\\(?:under|over)brace\b)/gs,'$1\\;');
 const svg=MathJax.tex2svg(view,{display:true}).querySelector('svg');
 if(!svg)throw Error('这条公式无法预览。');
 return {tex,mml,svg,mode,raw}
}
function toResult(m,key,style){
 const t=m.tex;
 switch(key){
 case 'tex':
   if(style==='disp')return '\\[\n'+t+'\n\\]';
   if(style==='inline')return '\\('+t+'\\)';
   if(style==='equation')return '\\begin{equation}\n'+t+'\n\\end{equation}';
   return t;
 case 'md':return style==='inline'?'$'+t+'$':'$$\n'+t+'\n$$';
 case 'mml':return m.mml;
 case 'word':return style==='omml'?WordExport.omml(m.mml):WordExport.linear(m.mml);
 case 'asc':return MoreFormats.ascii(m.mml);
 case 'text':return photo?.transcript?.tex===t?photo.transcript.plain:TableExport.read(t)?.tsv??MoreFormats.text(m.mml);
 case 'typ':return exportTypst(t);
 }
}
function showFormat(key){
 current=key;
 document.querySelectorAll('[data-out]').forEach(b=>b.classList.toggle('active',b.dataset.out===key));
 const more=['asc','typ','text'].includes(key);
 $('more').classList.toggle('active',more);$('more').innerHTML=(more?names[key]:'更多')+'<i data-i="down">'+icon('down')+'</i>';
 format.replaceChildren();$('stylePick').hidden=!options[key];
 for(const [val,title] of options[key]||[])format.add(new Option(title,val,false,val===selected[key]));
 output();
}
function output(){
 const word=current==='word', isXML=word&&selected.word==='omml';
 const tips={tex:'可粘贴到 LaTeX 编辑器',word:isXML?'复制 XML，或保存可编辑文档':'在 Word 中按 Alt + = 后粘贴',md:'适用于支持数学公式的编辑器',mml:'标准展示型数学标记',text:'适合聊天与笔记，复杂排版已简化',asc:'近似表示，请核对复杂结构',typ:'适用于 Typst 数学模式'};
 $('hint').textContent=tips[current];$('hint').title=tips[current];
 if(!$('copyTable').hidden)$('hint').textContent='表格中的公式保留为文字';
 $('saveLabel').textContent=word?'保存 .docx':'保存 .'+extensions[current];
 $('copyLabel').textContent='复制'+(isXML?' OMML':word?'线性公式':current==='text'?'文本':' '+names[current]);
 let ok=!!model&&!job;beta.value='';beta.classList.remove('bad');
 if(ok)try{beta.value=toResult(model,current,selected[current]);ok=!!beta.value}catch(e){beta.classList.add('bad');beta.value='此格式无法表示当前公式。请尝试其他输出格式。\n'+e.message;ok=false}
 beta.scrollTop=0;
 $('save').disabled=!ok&&!((word||current==='tex')&&model&&!job);$('copy').disabled=!ok;
 $('use').disabled=!ok||current==='text';$('use').hidden=current==='text';
 for(const k of ['copyImg','saveImg','minus','plus','scale'])$(k).disabled=!model||!!job;
}
function fit(){
 if(!model||job)return;
 const v=model.svg.viewBox.baseVal,w=Math.max(1,v.width),h=Math.max(1,v.height);
 // Keep Chinese labels legible in tall tables. The preview scrolls vertically.
 const minHeightScale=/<mtext>/.test(model.mml)&&h>5500 ? .018 : .007;
 const pad=!$('origin').hidden||$('canvas').classList.contains('system')?18:innerHeight<=650?28:55;
 const scale=Math.min(.033,Math.max(.007,($('stage').clientWidth-78)/w),Math.max(minHeightScale,($('stage').clientHeight-pad)/h))*zoom;
 model.svg.setAttribute('width',Math.max(1,w*scale));model.svg.setAttribute('height',Math.max(1,h*scale));
 $('scale').textContent=Math.round(zoom*100)+'%';
}
function currentTable(){
 if(job||!photo?.grid)return null;
 const table=TableExport.read(model?.tex??unpack(alpha.value));
 return table&&table.align.length===photo.grid.columns&&table.raw.length===photo.grid.rows?table:null;
}
function render(){
 clearTimeout(updateTimer);updateTimer=null;model=null;
 if(!ready)return;
 const raw=alpha.value;
 $('count').textContent=raw.length+' 字符';$('empty').hidden=!!raw.trim()||!!job;
 $('busy').hidden=!job;$('render').replaceChildren();$('render').hidden=true;$('error').hidden=true;
 $('badge').textContent='';$('undo').disabled=!undo.length;$('clear').disabled=!raw&&!photo;
 $('insert').disabled=!!job||!['auto','tex','md'].includes(kind.value);
 $('counthint').textContent=docIsExample?'示例可直接编辑':photo?.hasText?'请核对文字和下标':photo?'请对照原图检查下标':'';
 const adjusted=!!photo?.unfiltered&&!job&&raw===photo.unfiltered.corrected;
 $('counthint').hidden=adjusted;
 $('restoreOCR').hidden=!adjusted;
 if(adjusted)$('restoreOCR').textContent=photo.frame?'保留边缘重试':'还原末尾竖线';
 if(!job&&raw.trim()){
   try{
     model=convert(raw,kind.value);
     $('render').appendChild(model.svg);$('render').hidden=false;
     if(kind.value==='auto')$('badge').textContent=names[model.mode];
   }catch(e){
     $('error').hidden=false;const m=String(e.message||e);
     const missing=m.match(/Undefined control sequence\s+(\\[A-Za-z]+|\\.)/);
     $('error').textContent=missing?'预览无法识别命令 '+missing[1]+'。请核对拼写，或换用拾式支持的命令。':
        (/[\u3400-\u9fff]/.test(m)?'':'请检查输入格式、命令和括号。 ')+m.slice(0,230);
     // Old screenshots may have been copied as broken LaTeX by 1.0.5.
     // Offer an explicit, validated fix without rewriting typed input.
     if(['auto','tex','md'].includes(kind.value)){
       const fixed=removeSpacerRow(raw);
       if(fixed!==raw)try{
         convert(fixed,kind.value);
         const button=optButton('移除异常空行',()=>{
           if(!job&&alpha.value===raw)fill(fixed,kind.value,false,true);
         });
         button.className='small border';
         $('error').replaceChildren('两行公式之间有一行不完整的 LaTeX。',button);
       }catch{}
     }
   }
 }
 const table=currentTable();
 $('canvas').classList.toggle('system',!!model&&!!photo&&/\\left\s*\\\{/.test(model.tex)&&
   model.mml.includes('<mtable')&&model.svg.viewBox.baseVal.width<3.4*model.svg.viewBox.baseVal.height);
 $('checkGrid').hidden=!table;
 $('copyTable').hidden=!model||!TableExport.read(model.tex);
 if(table){
   const g=photo.grid;
   $('counthint').textContent=g.rows+' 行 × '+g.columns+' 列'+(g.small?' · 建议放大原文重截':g.review.size?' · '+g.review.size+' 格待核对':'');
 }
 fit();
 output();
}
function edit(evt){
 if(evt?.inputType==='insertFromPaste')zoom=1;
 docIsExample=false;clearTimeout(updateTimer);
 if(!alpha.value)forgetPhoto();
 updateTimer=setTimeout(render,145);
}
alpha.addEventListener('input',edit);kind.onchange=()=>{docIsExample=false;render()};
format.onchange=()=>{selected[current]=format.value;output()};
document.querySelectorAll('[data-out]').forEach(b=>b.onclick=()=>showFormat(b.dataset.out));
button('more',()=>popup($('more'),['asc','typ','text'].map(k=>[names[k],()=>showFormat(k),k===current])));
button('use',()=>{const k=current==='word'&&selected.word==='omml'?'omml':current;fill(beta.value,k)});
button('minus',()=>{zoom=Math.max(.4,zoom-.2);fit()});button('plus',()=>{zoom=Math.min(4,zoom+.2);fit()});button('scale',()=>{zoom=1;fit()});
button('examples',()=>popup($('examples'),Object.entries(examples).map(([k,v])=>[k,()=>fill(v,'auto',true),alpha.value===v])));
button('clear',()=>{fill('');alpha.focus()});
button('undo',()=>{
 let a=undo.pop();
 if(a?.s===alpha.value&&a.k===kind.value&&undo.length)a=undo.pop();
 if(!a)return;
 const keep=!!a.grid&&a.grid===photo?.grid;
 if(keep)a.grid.review=new Set(a.marks);
 fill(a.s,a.k,a.example,keep,false);
});
button('insert',()=>popup($('insert'),Object.entries({
 '分数　a / b':'\\frac{#}{b}','平方根　√x':'\\sqrt{#}','上下标　xᵢ²':'x_{#}^{2}','积分　∫':'\\int_{a}^{b} #\\,dx','求和　∑':'\\sum_{i=1}^{n} #','下大括号　⏟':'\\underbrace{#}_{说明}','矩阵　2 × 2':'\\begin{bmatrix} # & b \\\\ c & d \\end{bmatrix}'
}).map(([name,pattern])=>[name,()=>{
 const a=alpha.selectionStart,b=alpha.selectionEnd,p=alpha.value.slice(a,b)||'x';remember();
 alpha.setRangeText(pattern.replace('#',()=>p),a,b,'end');alpha.focus();const i=a+pattern.indexOf('#');alpha.setSelectionRange(i,i+p.length);edit();
}])));
function forgetPhoto(){
 photo=null;$('origin').hidden=true;$('original').removeAttribute('src');$('compare').hidden=true;$('compare').textContent='对照原图';
 $('ocrMode').value='smart';
 if(beforeText&&current==='text')showFormat(beforeText);
 beforeText=null;
}
function showPhoto(yes){$('origin').hidden=!yes;$('compare').textContent=yes?'收起原图':'对照原图';requestAnimationFrame(fit)}
function stopJob(kill=true){
 if(kill&&worker){worker.terminate();worker=null}
 if(job?.abort)job.abort();
 clearTimeout(timeout);job=null;alpha.readOnly=false;$('retry').disabled=false;kind.disabled=false;$('busy').hidden=true;
}
function failJob(text,persistent=false){
 if(photo?.lastProfile)$('ocrMode').value=photo.lastProfile;
 stopJob();render();
 if(persistent&&photo&&!alpha.value){
   $('empty').hidden=true;$('error').hidden=false;$('error').textContent=text;
   $('retry').hidden=false;
 }else toast(text);
}
function askWorker(task,type,inputs){
 return new Promise((resolve,reject)=>{
   if(!worker)worker=new Worker('ocr.js');
   task.abort=()=>reject(Error('已取消'));
   worker.onerror=()=>reject(Error('识别组件未能启动。请重启程序。'));
   worker.onmessage=({data:d})=>{
    if(job!==task)return;
    if('step' in d){$('progress').textContent='正在识别公式'+(d.total>1?' '+d.part+' / '+d.total:'')+'…';return}
    task.abort=null;
    if(d.error)reject(Object.assign(Error(d.error),{code:d.code}));
    else resolve(d.lines||d.result);
   };
   worker.postMessage({kind:type,inputs,partial:!!task.grid},inputs.map(v=>v.buffer));
 });
}
let beforeText=null;
async function readBraceFormula(task,source,layout,labels,number){
 // Decoding the entire box with several lines of small Chinese glyphs
 // can cause a repetition loop. Match the braces without those glyphs.
 const parts=[[layout.math,.065],[layout.math,.125]];
 if(!layout.tag&&labels.length<=2)parts.unshift([source,.125]);
 for(const [part,pad] of parts){
   if(job!==task)throw Error('已取消');
   try{
     const [item]=await askWorker(task,'math',tensors(part,'one',pad));
     let body=compactTex(item.tex);
     if(part===layout.math){
       // Extra glue is common where the labels used to be.
       body=body.replace(/(?:\\ |~)+/g,' ').replace(/[ \t]+/g,' ').replace(/ *\n/g,'\n').trim();
     }
     let fixed=MixedOCR.labelBraces(body,labels,part===layout.math);
     if(!fixed)continue;
     if(part===layout.math&&layout.boxed)fixed='\\boxed{'+fixed+'}';
     if(number)fixed+='\\qquad '+number;
     convert(fixed,'tex');
     return fixed;
   }catch(e){if(job!==task)throw e}
 }
 return null;
}
async function runOcr(mode,raw=false){
 if(!photo||!ready)return;
 if(job)stopJob();
 const task=job={mode},profile=$('ocrMode').value,source=photo;
 alpha.readOnly=true;kind.disabled=true;$('retry').disabled=true;
 $('progress').textContent=profile==='math'?'正在识别公式…':'正在识别文字…';
 render();
 timeout=setTimeout(()=>{if(job===task)failJob('识别超时，请缩小范围后重试。')},90000);
 try{
   let plan=null,regions=null,notice='',aligned=null,annotated=null;
   if(profile!=='math'){
     regions=MixedOCR.prepare(source,profile);
     if(profile==='table'&&!regions.table)throw Error('未找到对齐的行列，请截取至少两行、两列并保留列间空白。');
     let lines;
     try{
       const views=regions.views.concat(regions.captionViews||[]);
       lines=await askWorker(task,'text',views.map(v=>v.input));
     }catch(err){
       if(job!==task)return;
       if(profile!=='smart')throw err;
       worker?.terminate();worker=null;
       notice='文字模型未能运行，已使用纯公式识别。';
     }
     if(job!==task)return;
     if(lines){
       const layout=regions.annotation,notes=lines.splice(regions.views.length);
       const number=layout?.tag?MixedOCR.equationNumber(notes.pop()):null;
       const labels=MixedOCR.readCaptions(layout?.labels,notes);
       if(labels){
         $('progress').textContent='正在识别公式和括号下的中文…';
         annotated=await readBraceFormula(task,source,layout,labels,number);
         if(job!==task)return;
         if(!annotated)notice='未能匹配下括号，请对照原图核对说明文字。';
         else if(layout.tag&&!number)notice='右侧内容未确认为公式编号，请对照原图补充。';
       }
       if(!annotated)plan=MixedOCR.plan(regions,lines,profile);
     }
     if(!plan&&profile==='text')throw Error('没有找到清晰的文字，请裁去边框或缩小范围。');
     if(!plan&&!annotated&&!notice&&profile==='mixed')notice='没有检测到明确的中文，已按公式识别。';
   }
   task.grid=plan?.grid;
   if(!plan&&!annotated&&mode!=='whole'&&!raw){
     regions??=MixedOCR.layout(source);
     if(regions.equations||regions.system){
       $('progress').textContent='正在逐行识别公式…';
       try{
         const boxes=regions.system?.boxes||regions.boxes;
         const result=await askWorker(task,'math',boxes.map(box=>tensors(box,'one')[0]));
         if(job!==task)return;
         const value=alignedEquations(result.map(entry=>compactTex(entry.tex)),regions.system);
         if(value){convert(value,'tex');aligned=value}
       }catch{
         if(job!==task)return;
         // A split may be ambiguous. Retry with the entire original image.
       }
     }
   }
   const segments=(aligned||annotated)?[]:(plan?plan.maths:[source]).map(part=>tensors(part,mode));
   const inputs=segments.flat();
   let tokens=[];
   if(inputs.length){
     $('progress').textContent=plan?'正在识别混排中的公式…':'正在识别公式…';
     let result;
     try{result=await askWorker(task,'math',inputs)}
     catch(e){
       if(job!==task)return;
       if(e.code!=='repeat'||plan||inputs.length!==1)throw e;
       // Change the sampling margin once, without weakening the decoder's
       // repetition limit or keeping a partial expression.
       $('progress').textContent='正在调整公式边距重试…';
       result=await askWorker(task,'math',tensors(source,'one',.125));
     }
     if(job!==task)return;
     let pos=0;
     tokens=segments.map((group,i)=>group.map(()=>{
       const entry=result[pos++],value=compactTex(entry.tex);
       if(!task.grid)return value;
       // Don't let a failed crop swallow the remaining cells or inject
       // extra array separators into the result.
       const slot=task.grid.mathSlots[i];
       if(value&&!entry.failed)try{
         const parsed=TableExport.read('\\begin{array}{cc}'+value+' & z\\end{array}');
         if(parsed?.raw.length===1&&parsed.raw[0][1]==='z'){
           convert(value,'tex');
           return value;
         }
       }catch{}
       task.grid.review.add(slot);
       return '';
     }).join('\n\\qquad '));
   }
   const original=aligned||annotated||(plan?plan.join(tokens):tokens[0]);
   const tex=raw||plan?original:checkTrailingBar(original,source);
   if(!tex)throw Error('未识别到内容，请尝试更清晰的图片。');
   source.unfiltered=(!raw&&(source.frame||tex!==original))?{original,mode,corrected:tex}:null;
   source.lastProfile=profile;
   source.grid=task.grid;
   source.hasText=!!(plan||annotated);
   source.transcript=plan?.plain?{tex,plain:plan.plain}:null;
   stopJob(false);
   if(profile==='text'&&current!=='text'){beforeText=current;showFormat('text')}
   if(profile!=='text'&&beforeText){if(current==='text')showFormat(beforeText);beforeText=null}
   fill(tex,'tex',false,true);
   $('stage').scrollTo(0,0);
   const split=!!aligned||mode==='auto';
   $('retry').hidden=!!annotated;
   $('retry').textContent=split?'整图识别':'分段识别';
   $('retry').title=split?'使用整张公式图识别':'按较大空白分行或分段识别';
   if(!model)toast('已提取源码，部分内容需要手动修正。');
   else if(task.grid?.small)toast('原图中的字太小，请放大文档后重新截图，或点击「校对表格」逐格核对。');
   else if(notice)toast(notice);
 }catch(err){if(job===task)failJob('识别未完成。'+String(err.message||err).slice(0,130),true)}
}
$('ocrMode').onchange=()=>runOcr('one');
async function picture(url){
 try{
  const i=new Image();i.src=url;await i.decode();
  const p=cleanImage(i);if(job)stopJob();
  remember();docIsExample=false;alpha.value='';photo=p;
  const cropped=document.createElement('canvas'),gap=4;
  cropped.width=p.r-p.l+1+2*gap;cropped.height=p.b-p.t+1+2*gap;
  const ctx=cropped.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,cropped.width,cropped.height);
  ctx.drawImage(i,gap-p.l,gap-p.t,p.w,p.h);
  $('compare').hidden=false;$('retry').hidden=false;$('original').src=cropped.toDataURL();showPhoto(true);runOcr('one');
 }catch(e){toast(e.name==='EncodingError'?'请使用清晰的 PNG、JPG、BMP 或 WebP 图片。':e.message)}
}
button('retry',()=>runOcr($('retry').textContent==='分段识别'?'auto':'whole'));
button('restoreOCR',()=>{
 const prior=photo?.unfiltered;
 if(!prior||job||alpha.value!==prior.corrected)return;
 if(photo.original){
   try{photo=cleanImage(photo.original,false);runOcr(prior.mode,true)}catch(err){toast(err.message)}
 }else{
   photo.unfiltered=null;fill(prior.original,'tex',false,true)
 }
});
button('closePic',()=>showPhoto(false));button('compare',()=>showPhoto($('origin').hidden));
button('cancel',()=>failJob('已取消，可重新识别或恢复上一步'));
button('capture',()=>{if(native)send('capture');else $('picker').click()});
button('open',()=>$('picker').click());button('empty',()=>$('picker').click());
function importWord(bytes){
 const parts=fflate.unzipSync(bytes,{filter:x=>x.name==='word/document.xml'&&x.originalSize<12000000});
 if(!parts['word/document.xml'])throw Error('文档过大或格式无效，请使用未加密的 .docx 文件。');
 const str=dec.decode(parts['word/document.xml']);if(/<!DOCTYPE|<!ENTITY/i.test(str))throw Error('不支持此文档结构。');
 const doc=new DOMParser().parseFromString(str,'application/xml');
 const all=Array.from(doc.getElementsByTagNameNS('*','oMath'));
 if(!all.length)throw Error('没有找到可编辑的 Word 公式。文档中的图片请用截图识别。');
 const serializer=new XMLSerializer();
 const pick=n=>{const tex=MathImport.toTex(serializer.serializeToString(n));fill(tex,'tex')};
 if(all.length===1)return pick(all[0]);
 const pane=dialog('选择公式 · 共 '+all.length+' 条');
 for(const [i,n] of all.slice(0,300).entries()){
   const item=optButton((i+1)+'   '+n.textContent.trim().slice(0,150),()=>{try{pick(n);$('dialog').close()}catch(e){item.textContent=e.message}});
   item.className='entry';pane.append(item)
 }
 if(all.length>300)pane.append('只列出前 300 条公式。');
}
async function fileInput(file){
 if(!file)return;
 try{
   if(file.size>25*1024*1024)throw Error('请选择小于 25 MB 的文件。');
   const ext=file.name.toLowerCase().split('.').pop();
   if(/^(png|jpe?g|bmp|webp)$/.test(ext)||/^image\/(png|jpe?g|bmp|webp)$/.test(file.type)){
     const r=new FileReader();r.onload=()=>picture(r.result);r.onerror=()=>toast('图片读取失败');r.readAsDataURL(file);return;
   }
   if(ext==='docx'){importWord(new Uint8Array(await file.arrayBuffer()));return}
   const types={xml:'auto',txt:'auto',tex:'tex',typ:'typ',md:'md',omml:'omml',mathml:'mml',mml:'mml'};
   if(!Object.hasOwn(types,ext))throw Error('请打开图片、DOCX 或公式文本文件。');
   if(file.size>250000)throw Error('文本过长，请直接粘贴单条公式。');
   const str=(await file.text()).trim();
   if(str.length>60000)throw Error('请直接粘贴单条公式。');
   fill(str,types[ext]);
 }catch(e){toast(e.message)}
}
$('picker').onchange=e=>{fileInput(e.target.files[0]);e.target.value=''};
window.addEventListener('dragover',e=>{e.preventDefault();if(e.dataTransfer.types.includes('Files'))$('drop').hidden=false});
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').hidden=true});
window.addEventListener('drop',e=>{e.preventDefault();$('drop').hidden=true;fileInput(e.dataTransfer.files[0])});
function pasteText(t){
 if(!t?.trim())return;
 if(t.length>60000)return toast('内容过长，请只粘贴一条公式。');
 const k=(/^\s*(?:<|\$)/.test(t)||['mml','omml'].includes(kind.value))?'auto':kind.value;
 fill(t,k);
}
window.addEventListener('paste',e=>{
 if($('dialog').open)return;
 const clip=e.clipboardData,pic=Array.from(clip.files).find(f=>f.type.startsWith('image/'));
 if(pic){e.preventDefault();fileInput(pic)}
 else if(e.target!==alpha||docIsExample||alpha.selectionEnd-alpha.selectionStart===alpha.value.length){
   const text=clip.getData('text/plain');if(!text)return;
   e.preventDefault();pasteText(text)
 }
});
button('paste',()=>{if(native)send('paste');else toast('请按 Ctrl + V 直接粘贴')});
if(native)native.addEventListener('message',ev=>{
 const i=ev.data.indexOf('|'),k=ev.data.slice(0,i),v=ev.data.slice(i+1);
 if(k==='image')picture(v);
 if(k==='text')pasteText(v);
 if(k==='ok'||k==='error')toast(v);
 if(k==='hot'){
   $('hot').textContent=v==='1'?'Ctrl Alt F':'快捷键占用';
   $('capture').title=v==='1'?'暂时隐藏窗口，拖动框选屏幕上的公式':'Ctrl + Alt + F 已被占用。关闭其他版本后切回此窗口即可重试，也可直接点击截图。';
 }
});
function b64(bytes){
 let s='';for(let i=0;i<bytes.length;i+=25000)s+=String.fromCharCode(...bytes.subarray(i,i+25000));return btoa(s)
}
async function save(ext,bytes){
 if(native)send('save',ext+'|'+b64(bytes));
 else {const a=document.createElement('a');a.download='公式.'+ext;a.href=URL.createObjectURL(new Blob([bytes]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),12000)}
}
function svgImage(m){
 const svg=m.svg.cloneNode(true),vb=svg.viewBox.baseVal;
 const pad=140,scale=Math.min(.042,3600/(vb.width+pad*2),1750/(vb.height+pad*2));
 const w=Math.max(1,Math.ceil((vb.width+pad*2)*scale)),h=Math.max(1,Math.ceil((vb.height+pad*2)*scale));
 svg.setAttribute('viewBox',[vb.x-pad,vb.y-pad,vb.width+pad*2,vb.height+pad*2].join(' '));svg.setAttribute('width',w);svg.setAttribute('height',h);svg.removeAttribute('style');svg.removeAttribute('aria-hidden');svg.setAttribute('color','#111820');
 for(const el of svg.querySelectorAll('script,foreignObject,a,style,image'))el.remove();
 for(const part of svg.querySelectorAll('svg'))part.setAttribute('overflow','hidden');
 return {w,h,src:new XMLSerializer().serializeToString(svg)};
}
async function pngImage(info){
 const i=new Image(),url=URL.createObjectURL(new Blob([info.src],{type:'image/svg+xml'}));
 try{
   i.src=url;await i.decode();
   const c=document.createElement('canvas');c.width=info.w*2;c.height=info.h*2;
   const ctx=c.getContext('2d');ctx.drawImage(i,0,0,c.width,c.height);
   const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));return new Uint8Array(await blob.arrayBuffer())
 }finally{URL.revokeObjectURL(url)}
}
async function exportImage(ext){
 try{
   if(updateTimer)render();if(!model||job)return;
   const img=svgImage(model);
   if(ext==='svg')return save('svg',enc.encode(img.src));
   const png=await pngImage(img);
   if(ext==='copy')send('png',b64(png));else save('png',png);
 }catch(e){toast('导出失败。'+e.message)}
}
button('copyImg',()=>exportImage('copy'));
button('saveImg',()=>popup($('saveImg'),[['PNG 透明图片',()=>exportImage('png')],['SVG 矢量图片',()=>exportImage('svg')]]));
button('copy',async()=>{
 if(updateTimer)render();if(!model||job||$('copy').disabled)return;
 if(native)send('copy',beta.value);
 else try{await navigator.clipboard.writeText(beta.value);toast('已复制')}catch{beta.select()}
 remember();
});
button('save',async()=>{
 try{
   if(updateTimer)render();if(!model||job||$('save').disabled)return;
   remember();const ext=extensions[current];save(ext,current==='docx'||current==='word'?await WordExport.docx(model.mml):enc.encode(beta.value))
 }catch(e){toast('保存失败。'+e.message)}
});
button('hist',()=>{
 const root=dialog('本次记录');
 if(!recents.length){root.textContent='复制、保存或替换公式后可在这里找回。最多保留本次窗口的 20 条记录，关闭窗口后清除。';return}
 root.append(optButton('清空记录',()=>{recents=[];undo=[];$('undo').disabled=true;$('dialog').close()}));
 for(let a of recents){
  const b=optButton(a.s.slice(0,190),()=>{$('dialog').close();fill(a.s,a.k)});b.className='entry';root.append(b);
 }
});
button('help',()=>{
 const root=dialog('使用拾式');
 root.innerHTML='<h3>截取与粘贴</h3><p>点击「截取公式」或按 Ctrl + Alt + F，拖动框选一个公式，Esc 取消。按 Ctrl + V 可粘贴截图或文本，Ctrl + O 可打开图片、.docx 或公式文本。一次建议只截一个清晰算式，避免页码、图表和正文。</p>'+
 '<h3>中文与公式混排</h3><p>智能识别会先找出中文，再单独识别公式。原图左侧可以切换识别模式，同一张图会立即重试。中文漏识时选「公式+中文」，纯数学符号被读成汉字时选「纯公式」。只取汉字、英文或数字时选「纯文字」。尽量截取一行，给文字和公式之间留出空白。</p>'+
 '<h3>多行等式和中文注释</h3><p>多行等式请留出行距。截图时保留方程组左侧的完整大括号和外框。程序会尝试逐行识别，可点「整图识别」重试。识别下大括号的中文注释时，选择「智能识别」或「公式+中文」，截全括号和文字。请对照原图核对每条注释的位置。</p>'+
 '<h3>识别和复制表格</h3><p>请截取行列对齐的表格，保留列间空白。智能识别漏列时切换到「表格识别」。在「校对表格」中对照原图检查黄色单元格，尤其留意正负号和下标。点击「复制表格」可粘贴到飞书文档或电子表格。公式保留为线性文字，如 N_{G1}。没有识别出的公式会留空并标黄。</p>'+
 '<h3>选择输入格式</h3><p>自动识别适合 LaTeX、带 $ 的 Markdown 和数学 XML。AsciiMath、Typst、Word 线性公式请在输入栏手动选择。复制结果可按 Ctrl + Shift + C。</p>'+
 '<h3>在 Word 中继续编辑</h3><p>切到 Word 后点击「保存 .docx」，即可获得可编辑的数学公式。也可以按 Alt + = 新建 Word 公式，选 UnicodeMath 输入后粘贴线性公式并转换为专业格式。OMML 用于处理 Office XML 源码。</p>'+
 '<h3>检查识别结果</h3><p>对照原图检查上下标、符号、字母 o 和数字 0。过长的公式可分段截图。纯文本、AsciiMath 与 Word 线性格式可能简化矩阵、重音和注释。程序支持常用数学命令，不编译整篇论文或自定义宏。</p>'+
 '<h3>离线与本次记录</h3><p>识别模型随程序提供，无需联网。工作记录仅保存在当前窗口。窗口组件和缓存保存在 %LOCALAPPDATA%\\拾式。关闭所有拾式窗口后可清理该目录，下次启动时会自动重建。</p>';
 root.append(optButton('查看开源组件与许可',async()=>{const data=await(await fetch('licenses.txt')).text();const pre=document.createElement('pre');pre.textContent=data;dialog('开源许可').append(pre)}));
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){$('menu').hidden=true;if(job)failJob('识别已取消');return}
 if($('dialog').open)return;
 if(!$('menu').hidden&&['ArrowUp','ArrowDown'].includes(e.key)){
  e.preventDefault();const all=[...$('menu').children],k=all.indexOf(document.activeElement);all[(k+(e.key==='ArrowUp'?-1:1)+all.length)%all.length].focus();return
 }
 if(e.ctrlKey&&e.code==='KeyO'){e.preventDefault();$('picker').click()}
 if(e.ctrlKey&&e.shiftKey&&e.code==='KeyC'){e.preventDefault();$('copy').click()}
 if(e.ctrlKey&&e.code==='KeyS'){e.preventDefault();$('save').click()}
});
MathJax.startup.promise.then(()=>{
 ready=true;showFormat('tex');fill(examples['傅里叶级数'],'auto',true);
 alpha.addEventListener('focus',()=>{if(docIsExample)alpha.select()});
 send('ready');window.appReady=true
}).catch(e=>{$('error').hidden=false;$('error').textContent='公式组件未能启动。'+e.message});
