/* Browser-only Presentation MathML → Office Math and UnicodeMath.
 * Keep both outputs on the same traversal so grouping decisions stay in sync.
 * No user XML is copied verbatim into a document, including annotations. */
(function (root) {
  'use strict';
  const office = 'http://schemas.openxmlformats.org/officeDocument/2006/';
  const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const pkg = 'http://schemas.openxmlformats.org/package/2006/';
  const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const tag = (k,body) => '<m:'+k+'>'+body+'</m:'+k+'>';
  const prop = (k,v) => '<m:'+k+' m:val="'+esc(v)+'"/>';
  const name = node => node ? (node.localName || node.nodeName).toLowerCase() : '';
  const kids = node => Array.from(node.childNodes).filter(c=>c.nodeType===1 && !/^annotation/.test(name(c)));
  const text = node => node ? node.textContent.replace(/[\u200b\u2061-\u2064]/gu,'') : '';
  const item = (xml='',linear='',kind='') => ({xml,linear,kind});
  const blank = item();
  const arg = s => /^[\p{L}\p{Nd}]+$|^[∞∅∂∇]$/u.test(s) ? s : '('+s+')';
  const styles = {'bold':'b','italic':'i','bold-italic':'bi','normal':'p'};
  const scripts = {'script':'script','double-struck':'double-struck','sans-serif':'sans-serif',
                   'monospace':'monospace','fraktur':'fraktur'};
  const accents = {'^':'\u0302','ˆ':'\u0302','ˇ':'\u030c','~':'\u0303','˜':'\u0303','˙':'\u0307',
    '¨':'\u0308','…':'\u20db','⃛':'\u20db','⃜':'\u20dc','¯':'\u0304','→':'\u20d7','←':'\u20d6','↔':'\u20e1',
    '˘':'\u0306','´':'\u0301','ˋ':'\u0300','˚':'\u030a','∘':'\u030a'};
  const bigOp = /^[∑∏∐∫-∳⋀-⋃⨀-⨜]$/u;
  const groups = /^[⏜-⏡⎴⎵]$/u;
  const pair = {'(':')','[':']','{':'}','⟨':'⟩','⌊':'⌋','⌈':'⌉','|':'|','‖':'‖','⟦':'⟧'};
  const isGroup = o => o.kind==='group';
  const isScript = o => o.kind==='script';

  function run(s,variant='',plain=false) {
    if (!s) return '';
    let pr='';
    if (plain) pr='<m:nor/>';
    else {
      const script=scripts[variant.replace(/^(?:bold-|italic-)+|-(?:bold|italic)$/g,'')];
      if (script) pr=prop('scr',script);
      const style=styles[variant] || (/bold/.test(variant) ? /italic/.test(variant)?'bi':'b' : /italic/.test(variant)?'i':script?'p':'');
      if (style) pr+=prop('sty',style);
    }
    return tag('r',(pr ? tag('rPr',pr) : '')+'<m:t xml:space="preserve">'+esc(s)+'</m:t>');
  }
  function token(node,variant) {
    const k=name(node), s=text(node);
    if (k==='mtext' || k==='ms') {
      const v=k==='ms' ? '"'+s+'"' : s;
      return item(run(v,'',true), v.trim() ? '"'+v.replace(/"/g,'\\"')+'"' : v);
    }
    if (!s && node.textContent==='\u2061') return item('',' ','apply');
    if (k==='mo' && bigOp.test(s)) return nary(s,null,null,!/[∫-∳⨋-⨜]/u.test(s));
    if (!variant && (k==='mo'||(k==='mi' && Array.from(s).length>1))) variant='normal';
    let u=s==='/' ? '\\/' : s;
    if (k==='mo' && /^[_^@&#]$/.test(s)) u='\\'+s;
    if (k==='mi' && variant==='double-struck') u=Array.from(s,ch=>{
      const legacy={'C':'ℂ','H':'ℍ','N':'ℕ','P':'ℙ','Q':'ℚ','R':'ℝ','Z':'ℤ'};
      return legacy[ch] || (/[A-Z]/.test(ch)?String.fromCodePoint(0x1d538+ch.charCodeAt(0)-65):
        /[a-z]/.test(ch)?String.fromCodePoint(0x1d552+ch.charCodeAt(0)-97):ch);
    }).join('');
    return item(run(s,variant),u,k==='mo'?'op':'atom');
  }
  function space(node) {
    const value=node.getAttribute('width')||'';
    const n=parseFloat(value);
    if (n<=0 || /^negative/.test(value)) return blank;
    const em=n/(/pt$|px$/.test(value)?12:/ex$/.test(value)?2:1);
    const s=em>=1?'\u2003'.repeat(Math.min(8,Math.round(em))):em>=0.45?'\u2002':em>=0.22?'\u2005':'\u2009';
    return item(run(s),s,'space');
  }
  function scripted(base,sub,sup) {
    const parts=tag('e',base.xml)+(sub?tag('sub',sub.xml):'')+(sup?tag('sup',sup.xml):'');
    const kind=sub?sup?'sSubSup':'sSub':'sSup';
    const u=['atom','op','fence','group','accent','root'].includes(base.kind) ? base.linear : '('+base.linear+')';
    return item(tag(kind,parts),u+(sub?'_'+arg(sub.linear):'')+(sup?'^'+arg(sup.linear):''),'script');
  }
  function nary(sign,sub,sup,centered) {
    const pr=tag('naryPr',prop('chr',sign)+prop('limLoc',centered?'undOvr':'subSup')+prop('grow','1')+
      prop('subHide',sub?'0':'1')+prop('supHide',sup?'0':'1'));
    const inner=pr+tag('sub',sub?sub.xml:'')+tag('sup',sup?sup.xml:'');
    const linear=sign+(sub?'_'+arg(sub.linear):'')+(sup?'^'+arg(sup.linear):'');
    const wrap=body=>item(tag('nary',inner+tag('e',body.xml)),linear+(body.linear?'▒'+body.linear:''),'nary');
    return Object.assign(wrap(blank),{wrap});
  }
  function overUnder(base,mark,above,node) {
    const v=text(node).trim(), pos=above?'top':'bot';
    if (groups.test(v)) {
      const pr=tag('groupChrPr',prop('chr',v)+prop('pos',pos)+prop('vertJc',above?'bot':'top'));
      return item(tag('groupChr',pr+tag('e',base.xml)),v+'('+base.linear+')','group');
    }
    if (/^[―‾̲̅_]$/.test(v) && name(node)==='mo') {
      return item(tag('bar',tag('barPr',prop('pos',pos))+tag('e',base.xml)),
        (above?'¯':'▁')+'('+base.linear+')','accent');
    }
    if (above && name(node)==='mo' && node.getAttribute('accent')!=='false' &&
        (accents[v] || /^[\u0300-\u036f\u20d0-\u20ff]$/.test(v))) {
      const ch=accents[v] || v;
      return item(tag('acc',tag('accPr',prop('chr',ch))+tag('e',base.xml)),arg(base.linear)+ch,'accent');
    }
    const join=isGroup(base)?above?'^':'_':above?'┴':'┬';
    return item(tag(above?'limUpp':'limLow',tag('e',base.xml)+tag('lim',mark.xml)),
      base.linear+join+arg(mark.linear),'script');
  }
  function fence(left,right,inner) {
    left=left.trim(); right=right.trim();
    if (left.length>1 || right.length>1)
      return item(run(left)+inner.xml+run(right),left+inner.linear+right,'fence');
    if (!left && !right) return inner;
    const pr=tag('dPr',prop('begChr',left)+prop('endChr',right)+prop('grow','1'));
    // Separate a missing right delimiter from an enclosing group's ')'.
    const u=left && right ? left+inner.linear+right : '├'+left+inner.linear+'┤'+(right||' ');
    return item(tag('d',pr+tag('e',inner.xml)),u,'fence');
  }
  function join(parts) {
    if (!parts.length) return blank;
    if (parts.length===1) return parts[0];
    let u='',xml='',prev=null;
    for (const p of parts) {
      if (!p.linear && !p.xml) continue;
      if (prev && ((isScript(prev) && /^[\p{L}\p{Nd}]/u.test(p.linear)) ||
          (prev.kind==='frac' && !['op','space','apply'].includes(p.kind)) ||
          (p.kind==='frac' && !['op','space','apply'].includes(prev.kind)))) u+=' ';
      u+=p.linear;
      xml+=p.xml;
      prev=p;
    }
    return item(xml,u,'row');
  }
  // Close a pending large operator at the next top-level relation. The
  // operand then becomes editable inside the sum/integral instead of a blank box.
  function sequence(parts) {
    if (parts.length===1) return parts[0];
    // MathJax emits U+2061 explicitly between a function name and argument.
    // Fold from the right so nested calls keep their natural editing order.
    if (parts.some(p=>p.kind==='apply')) {
      const reversed=[];
      for (let i=parts.length-1;i>=0;i--) {
        const p=parts[i],prev=parts[i-1],next=reversed[reversed.length-1];
        if (p.kind==='apply' && prev && next && !prev.wrap && !next.wrap &&
            ['atom','script'].includes(prev.kind) &&
            ['atom','root','accent','fence','script','frac','function','group','matrix'].includes(next.kind)) {
          reversed.pop();
          reversed.push(item(tag('func',tag('fName',prev.xml)+tag('e',next.xml)),
            prev.linear+' '+next.linear,'function'));
          i--;
        } else reversed.push(p);
      }
      parts=reversed.reverse();
    }
    if (!parts.some(p=>p.wrap)) return join(parts);
    const out=[],stack=[];
    let acc=[],depth=0;
    const flush=()=>{
      let body=join(acc);
      while (stack.length) {
        const frame=stack.pop();
        body=join(frame.before.concat(frame.op.wrap(body)));
      }
      out.push(body); acc=[];
    };
    for (const p of parts) {
      if (p.kind==='op') {
        if (/^[([{⟨⌊⌈]$/.test(p.linear)) depth++;
        if (/^[)\]}⟩⌋⌉]$/.test(p.linear)) depth=Math.max(0,depth-1);
      }
      if (p.wrap) {
        stack.push({before:acc,op:p}); acc=[];
      } else if (stack.length && acc.length && !depth &&
                 ((p.kind==='op' && /^[+,;=≡→:−±∓<>≤≥≠≈∼≃∈∉⇔⇒]$/.test(p.linear)) ||
                  (p.kind==='space' && p.linear.includes('\u2003')))) {
        flush();out.push(p);
      } else acc.push(p);
    }
    flush();
    return join(out);
  }
  function matrix(node,variant) {
    const rows=kids(node).filter(r=>['mtr','mlabeledtr'].includes(name(r))).map(r=>
      kids(r).slice(name(r)==='mlabeledtr'?1:0).map(c=>convert(c,variant)));
    if (rows.length===0) return blank;
    const count=Math.max(1,...rows.map(r=>r.length));
    if (count>64) throw new Error('Word 公式矩阵最多支持 64 列，请拆分矩阵。');
    const align=(node.getAttribute('columnalign')||'center').split(/\s+/);
    const cols=Array.from({length:count},(_,i)=>{
      const jc=align[Math.min(i,align.length-1)];
      return tag('mc',tag('mcPr',prop('count',1)+prop('mcJc',/^(right|left)$/.test(jc)?jc:'center')));
    }).join('');
    const mPr=tag('mPr',prop('plcHide',1)+tag('mcs',cols));
    const content=rows.map(r=>{
      while (r.length<count) r.push(blank);
      return tag('mr',r.map(c=>tag('e',c.xml)).join(''));
    }).join('');
    return item(tag('m',mPr+content),'■('+rows.map(r=>r.map(c=>c.linear).join('&')).join('@')+')','matrix');
  }
  function convert(node,inherited='') {
    if (!node) return blank;
    const k=name(node),v=node.getAttribute('mathvariant')||inherited;
    if (['mi','mn','mo','mtext','ms'].includes(k)) return token(node,v);
    if (k==='mspace') return space(node);
    if (k==='mtable') return matrix(node,v);
    if (k==='merror') throw new Error('请先修正公式中的错误。');
    const c=kids(node);
    if (k==='semantics'||k==='maction') return convert(c[0],v);
    const parts=c.map(n=>convert(n,v));
    const [a=blank,b=blank,d=blank]=parts;
    switch(k) {
      case 'mfrac': {
        const noBar=/^0(?:\.0+)?(?:pt|px|em|ex|%)?$/.test(node.getAttribute('linethickness')||'');
        const skew=node.getAttribute('bevelled')==='true';
        const pr=tag('fPr',prop('type',noBar?'noBar':skew?'skw':'bar'));
        return item(tag('f',pr+tag('num',a.xml)+tag('den',b.xml)),arg(a.linear)+(noBar?'¦':skew?'⁄':'/')+arg(b.linear),'frac');
      }
      case 'msqrt':
      case 'mroot': {
        const sq=k==='msqrt',rad=sq?sequence(parts):a,degree=sq?blank:b;
        return item(tag('rad',tag('radPr',prop('degHide',sq?1:0))+tag('deg',degree.xml)+tag('e',rad.xml)),
          '√('+(sq?'':degree.linear+'&')+rad.linear+')','root');
      }
      case 'msub': case 'msup': case 'msubsup':
      case 'munder': case 'mover': case 'munderover': {
        const isOverUnder=['munder','mover','munderover'].includes(k);
        const lo=['msup','mover'].includes(k)?null:b;
        const hi=['msub','munder'].includes(k)?null:lo?d:b;
        if (a.wrap) return nary(a.linear,lo,hi,isOverUnder);
        if (!isOverUnder) return scripted(a,lo,hi);
        const below=lo?overUnder(a,lo,false,c[1]):a;
        return hi?overUnder(below,hi,true,c[lo?2:1]):below;
      }
      case 'mmultiscripts': {
        const pivot=c.findIndex(x=>name(x)==='mprescripts');
        let base=a;
        for (let i=1;i<(pivot<0?c.length:pivot);i+=2) {
          const sub=name(c[i])==='none'?null:parts[i],sup=name(c[i+1])==='none'?null:parts[i+1];
          if (sub||sup) base=scripted(base,sub,sup);
        }
        if (pivot>=0) for (let i=pivot+1;i<c.length;i+=2) {
          const sub=parts[i]||blank,sup=parts[i+1]||blank;
          base=item(tag('sPre',tag('sub',sub.xml)+tag('sup',sup.xml)+tag('e',base.xml)),
            '('+(sub.linear?'_'+arg(sub.linear):'')+(sup.linear?'^'+arg(sup.linear):'')+')'+base.linear,'script');
        }
        return base;
      }
      case 'mfenced': {
        const left=node.hasAttribute('open')?node.getAttribute('open'):'(';
        const right=node.hasAttribute('close')?node.getAttribute('close'):')';
        const sep=Array.from(node.hasAttribute('separators')?node.getAttribute('separators').replace(/\s/g,''):',');
        const xs=[];
        parts.forEach((p,i)=>{
          const s=sep[Math.min(i-1,sep.length-1)];
          if (i && s) xs.push(item(run(s),s,'op'));
          xs.push(p);
        });
        return fence(left,right,sequence(xs));
      }
      case 'menclose': {
        const inner=sequence(parts),n=node.getAttribute('notation')||'';
        if (/(?:^|\s)(?:box|roundedbox)(?:$|\s)/.test(n))
          return item(tag('borderBox',tag('e',inner.xml)),'▭('+inner.linear+')','fence');
        return inner;
      }
      case 'mphantom': {
        const inner=sequence(parts);
        return item(tag('phant',tag('phantPr',prop('show',0))+tag('e',inner.xml)),'⟡('+inner.linear+')');
      }
      case 'math': case 'mrow': case 'mstyle': {
        if (parts.length>=3) {
          const z=c.length-1,l=text(c[0]).trim(),r=text(c[z]).trim();
          const marked=c[0].getAttribute('data-mjx-texclass')==='OPEN' && c[z].getAttribute('data-mjx-texclass')==='CLOSE';
          const simple=a.kind==='op' && parts[z].kind==='op' && pair[l]===r &&
            !parts.slice(1,z).some(p=>p.kind==='op' && (p.linear===l||p.linear===r));
          if (marked||simple) return fence(l,r,sequence(parts.slice(1,z)));
        }
        return sequence(parts);
      }
      default: return sequence(parts);
    }
  }
  function read(source) {
    if (typeof source!=='string' || /<!\s*(?:DOCTYPE|ENTITY)/i.test(source)) throw new Error('请输入有效的 MathML 公式。');
    const doc=new DOMParser().parseFromString(source,'application/xml');
    if (name(doc.documentElement)!=='math' || doc.getElementsByTagName('parsererror').length)
      throw new Error('MathML 解析失败，请检查标签和符号。');
    return convert(doc.documentElement);
  }
  function omml(source) {
    return '<m:oMath xmlns:m="'+office+'math">'+read(source).xml+'</m:oMath>';
  }
  async function docx(source) {
    if (!root.fflate?.zipSync) throw new Error('Word 导出组件未加载。');
    const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const bytes=s=>new TextEncoder().encode(xml+s);
    const types='<Types xmlns="'+pkg+'content-types">'+
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
      '<Default Extension="xml" ContentType="application/xml"/>'+
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'+
      '</Types>';
    const rels='<Relationships xmlns="'+pkg+'relationships"><Relationship Id="rId1" Type="'+
      office+'relationships/officeDocument" Target="word/document.xml"/></Relationships>';
    const document='<w:document xmlns:w="'+word+'" xmlns:m="'+office+'math"><w:body>'+
      '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><m:oMathPara><m:oMathParaPr><m:jc m:val="center"/>'+
      '</m:oMathParaPr>'+omml(source)+'</m:oMathPara></w:p>'+
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="850" w:bottom="1134" '+
      'w:left="850" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>';
    return root.fflate.zipSync({'[Content_Types].xml':bytes(types),'_rels/.rels':bytes(rels),
      'word/document.xml':bytes(document)},{level:6});
  }
  root.WordExport=Object.freeze({omml,linear:source=>read(source).linear.trim(),docx});
})(window);
