'use strict';

// Always parse the current source, including any edits made after recognition.
button('copyTable',async()=>{
  if(updateTimer)render();
  const table=TableExport.read(model?.tex);
  if(!model||!table)return;
  if(native)send('table',b64(enc.encode(table.html))+'|'+table.tsv);
  else try{
    const data={'text/plain':new Blob([table.tsv],{type:'text/plain'}),
                'text/html':new Blob([table.html],{type:'text/html'})};
    await navigator.clipboard.write([new ClipboardItem(data)]);
    toast('已复制表格，公式以文本保留');
  }catch{toast('无法访问剪贴板，请在「更多」中选择「纯文本」后复制。')}
  remember();
});

button('checkGrid',()=>{
  if(updateTimer)render();
  const table=currentTable();
  if(!table)return;
  const source=photo,grid=photo.grid,raw=alpha.value;
  const {rows,columns,rects,review}=grid;
  const root=dialog('校对表格 · '+rows+' 行 × '+columns+' 列');
  root.append($('gridTemplate').content.cloneNode(true));
  const body=root.querySelector('tbody'),canvas=root.querySelector('canvas');
  body.parentNode.style.setProperty('--grid-width',columns*137+'px');
  const next=$('nextCheck'),msg=$('gridMsg'),inputs=[];
  const flagged=[...review].sort((a,b)=>a-b);
  let active=-1;
  const position=i=>'第 '+(Math.floor(i/columns)+1)+' 行，第 '+(i%columns+1)+' 列';
  function showCell(i){
    active=i;
    $('cellPosition').textContent=position(i)+(review.has(i)?' · 请核对':'');
    const bounds=rects[i];
    canvas.hidden=!bounds;
    canvas.nextElementSibling.hidden=!!bounds;
    if(!bounds)return;
    const [x,y,endX,endY]=bounds;
    const gap=Math.max(2,Math.round((endY-y)*.14));
    const l=Math.max(source.l,x-gap),t=Math.max(source.t,y-gap);
    const r=Math.min(source.r,endX+gap),b=Math.min(source.b,endY+gap);
    // Use the original colours for comparison, including dark-mode captures.
    const image=$('original');
    const scale=Math.min(4,460/(r-l+1),108/(b-t+1));
    canvas.width=Math.max(1,Math.round((r-l+1)*scale));
    canvas.height=Math.max(1,Math.round((b-t+1)*scale));
    canvas.getContext('2d').drawImage(image,l-source.l+4,t-source.t+4,r-l+1,b-t+1,0,0,canvas.width,canvas.height);
  }
  if(flagged.length){
    next.hidden=false;
    next.textContent='下一处待核对 · '+flagged.length;
    next.onclick=()=>inputs[flagged.find(i=>i>active)??flagged[0]].focus();
  }
  const note=grid.small?'原图字较小，建议放大原文后重新截图。':flagged.length?'黄色表示识别不确定或经同行校正的单元格。':'请留意正负号、字母大小写和上下标。';
  msg.textContent=note;
  for(const [r,row] of table.raw.entries()){
    const tr=body.insertRow();
    for(const [c,item] of row.entries()){
      const i=r*columns+c,cell=tr.insertCell(),field=document.createElement('input');
      const literal=/^\\text\{(?:\\.|[^{}\\])*\}$/.test(item);
      const initial=literal?table.cells[r][c]:item;
      field.type='text';field.spellcheck=false;field.value=initial;
      field.setAttribute('aria-label',position(i)+(review.has(i)?'，请核对':''));
      if(review.has(i))cell.classList.add('uncertain');
      field.onfocus=()=>showCell(i);
      field.oninput=()=>{
        cell.classList.toggle('modified',field.value!==initial);
        msg.textContent=note;msg.classList.remove('invalid');
      };
      field.onkeydown=e=>{
        if(e.key==='Enter'&&!e.isComposing){
          e.preventDefault();
          inputs[(i+columns)%rects.length].focus();
        }
      };
      field.toTex=()=>{
        if(field.value===initial)return item;
        const value=field.value.trim();
        if(!value)return '';
        if(!/[\\^_]/.test(value)&&(literal||/\p{Script=Han}/u.test(value)))return MixedOCR.literal(value);
        return value;
      };
      inputs.push(field);
      cell.append(field);
    }
  }
  $('discardGrid').onclick=()=>$('dialog').close();
  $('applyGrid').onclick=()=>{
    if(photo!==source||job||alpha.value!==raw||source.grid!==grid){
      msg.textContent='原图或输入已更新，请关闭后重新校对。';msg.classList.add('invalid');return;
    }
    const cells=table.raw.map((row,r)=>row.map((_,c)=>inputs[r*columns+c].toTex()));
    const tex='\\begin{array}{'+table.align+'}\n'+cells.map(row=>row.join(' & ')).join(' \\\\\n')+'\n\\end{array}';
    try{
      const check=TableExport.read(tex);
      if(!check||JSON.stringify(check.raw)!==JSON.stringify(cells))throw Error('请检查分隔符');
      convert(tex,'tex');
    }catch{
      msg.textContent='请检查公式命令、括号或多余的分隔符。';
      msg.classList.add('invalid');
      for(const input of inputs){
        const value=input.toTex();
        if(value)try{convert(value,'tex')}catch{input.focus();break}
      }
      return;
    }
    $('dialog').close();
    if(tex===raw)return;
    remember();
    inputs.forEach((field,i)=>{if(field.parentNode.classList.contains('modified'))review.delete(i)});
    fill(tex,'tex',false,true,false);
  };
  inputs[flagged[0]??0].focus();
});
