'use strict';
// Coordinates refer to the normalized, light-background canvas. Keeping the
// original pixels for each math crop preserves scripts, bold glyphs and fractions.
const MixedOCR=(()=>{
  const han=c=>/\p{Script=Han}/u.test(c);
  const spaces=c=>/\s/u.test(c);
  const punct=c=>/[，。；、：（）！？《》“”‘’]/u.test(c);

  function runs(list,lo,hi,empty=0){
    const out=[];
    for(let i=lo;i<=hi;){
      if(!list[i]){i++;continue}
      let a=i;
      while(i<=hi&&list[i])i++;
      if(out.length&&a-out.at(-1)[1]-1<=empty)out.at(-1)[1]=i-1;
      else out.push([a,i-1]);
    }
    return out;
  }
  function layout(photo,forced=false){
    const {l,r,t,b,w,h,src}=photo;
    const pixels=src.getContext('2d').getImageData(0,0,w,h).data;
    const rows=new Uint16Array(h),cols=new Uint16Array(w);
    const ink=(x,y)=>pixels[(y*w+x)*4]<177;
    for(let y=t;y<=b;y++)for(let x=l;x<=r;x++)if(ink(x,y)){rows[y]++;cols[x]++}
    // A repeated set of long, thin rulings belongs to the grid. One bar in
    // a fraction or the two delimiters around a matrix are not a grid.
    function ruling(axis,lo,hi,length){
      const lines=runs(axis.map(v=>v>=length*.83?1:0),lo,hi);
      return lines.length>=3&&lines.every(([a,z])=>z-a<Math.max(4,length*.012))?lines:[];
    }
    const horizontal=ruling(rows,t,b,r-l+1),vertical=ruling(cols,l,r,b-t+1);
    function crop(left,right,top,bottom){
      const counts=new Uint16Array(w);
      let x0=w,x1=-1,y0=h,y1=-1;
      for(let y=top;y<=bottom;y++){
        if(!rows[y])continue;
        for(let x=left;x<=right;x++)if(cols[x]&&ink(x,y)){
          counts[x]++;x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
        }
      }
      if(x1<x0)return null;
      return {l:x0,r:x1,t:y0,b:y1,w,h,src,cols:counts};
    }
    function braceArea(){
      if(forced||horizontal.length||vertical.length>3||b-t<24)return null;
      // An equation number can extend beyond the frame. Find both vertical
      // sides first, then verify the horizontal rules at the frame's width.
      let left=l,right=r,top=t,bottom=b,axis=rows,boxed=false,tag=null;
      const walls=runs(cols.map(n=>n>=(b-t+1)*.87?1:0),l,r);
      const inset=Math.max(1,Math.ceil((b-t+1)*.01));
      if(walls.length>=2&&walls[0][0]-l<=inset){
        // A tall left brace may itself have a nearly solid vertical stem.
        const end=walls.at(-1)[1],side=(end-l+1)*.92;
        while(top<t+inset&&rows[top]<side)top++;
        while(bottom>b-inset&&rows[bottom]<side)bottom--;
        if(rows[top]<side||rows[bottom]<side||end-l<(r-l)*.6)return null;
        boxed=true;
        // Exclude the antialiasing fringe of a rescaled screenshot.
        left=walls[0][1]+1+inset;right=walls.at(-1)[0]-1-inset;
        while(top<bottom&&rows[top]>=side)top++;
        while(bottom>top&&rows[bottom]>=side)bottom--;
        top+=inset;bottom-=inset;
        tag=crop(end+1+inset,r,t,b);
        if(tag&&(tag.l-end<3||tag.b-tag.t>(b-t)*.55))return null;
        axis=new Uint16Array(h);
        for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++)if(ink(x,y))axis[y]++;
      }
      return {left,right,top,bottom,axis,boxed,tag};
    }
    function captions({left,right,top,bottom,axis,boxed,tag}){
      const bands=runs(axis,top,bottom);
      if(bands.length<3)return null;
      const [a,z]=bands.at(-1),[u,v]=bands.at(-2),height=z-a+1,bh=v-u+1;
      if(height<8||bh<4||bh>height*1.8||z-top<height*2)return null;
      const spans=(y0,y1,gap)=>{
        const band=crop(left,right,y0,y1);
        return band?runs(band.cols,left,right,gap):[];
      };
      const labels=spans(a,z,Math.floor(height*.5)),braces=spans(u,v,2);
      if(!labels.length||labels.length>8||labels.length!==braces.length)return null;
      for(const [i,[x0,x1]] of braces.entries()){
        const [p,q]=labels[i],width=x1-x0+1;
        if(width<bh*1.6||Math.abs(x0+x1-p-q)>height) return null;
        // The bottom tip must be near the middle of a wide brace.
        const tip=crop(x0,x1,v-Math.floor(bh*.15),v);
        if(!tip||tip.l<x0+.23*width||tip.r>x1-.23*width)return null;
      }
      // Keep the actual underbraces in the math crop. Their tips anchor
      // the labels, while the Han glyphs are read only by the text model.
      const math=crop(left,right,top,v);
      if(!math)return null;
      return {boxed,tag,math,labels:labels.map(([x0,x1])=>crop(x0,x1,a,z))};
    }
    // Downsampling can make a thin frame lighter than the glyph threshold.
    // Check all four sides outside the ink, without admitting faint pixels
    // into the equation crops or treating an isolated rule as a frame.
    function faintFrame(){
      if(forced||horizontal.length||vertical.length>3||b-t<24)return null;
      const margin=Math.ceil((b-t+1)*.28);
      function side(start,step,limit,lo,hi,vertical){
        const tolerance=(hi-lo+1)*.04;
        for(let i=start;i>=0&&i<limit&&Math.abs(i-start)<=margin;i+=step){
          let gaps=0;
          for(let j=lo;j<=hi&&gaps<=tolerance;j++)if(pixels[4*(vertical?j*w+i:i*w+j)]>=228)gaps++;
          if(gaps<=tolerance)return i-step;
        }
        return null;
      }
      const left=side(l,-1,w,t,b,true);
      if(left===null)return null;
      const right=side(r,1,w,t,b,true),top=side(t,-1,h,l,r,false),bottom=side(b,1,h,l,r,false);
      if(right===null||top===null||bottom===null)return null;
      return {left,right,top,bottom,boxed:true};
    }
    function leftBrace(block){
      const first=runs(block.cols,block.l,block.r)[0];
      if(!first)return null;
      const [x0,x1]=first;
      const width=x1-x0+1,height=block.b-block.t+1;
      if(width<4||width>height*.32||width<height*.02||block.r-x1<width*2)return null;
      // The two hooks turn right and the centre tip points left. Check the
      // straight stems too, to exclude parentheses, brackets and vertical bars.
      const brace=crop(x0,x1,block.t,block.b);
      const span=brace.b-brace.t;
      if(span<height*.85)return null;
      let filled=0;
      for(let y=brace.t;y<=brace.b;y++){
        let a=x0,z=x1;
        while(a<=z&&!ink(a,y))a++;
        if(a>z)continue;
        while(!ink(z,y))z--;
        filled++;
        const d=Math.abs((y-brace.t)/span-.5);
        if((a===x0&&d>.12)||(z===x1&&d<.36))return null;
        if(d>.15&&d<.35&&Math.abs(a+z-x0-x1)>width*.55)return null;
      }
      const hook=Math.ceil(span*.1);
      if(filled<(span+1)*.94||crop(x0,x1,brace.t,brace.t+hook).r<x1-width*.2||
         crop(x0,x1,brace.b-hook,brace.b).r<x1-width*.2)return null;
      return {end:x1,width};
    }
    // Without a brace, require an isolated pair of short, equal-width
    // horizontal strokes in every row before splitting uneven row heights.
    function hasEquals(box){
      return runs(box.cols,box.l,box.r).some(([a,z])=>{
        const width=z-a+1;
        if(width<4||a===box.l||z===box.r||width>box.b-box.t+1)return false;
        const bars=new Uint16Array(box.b-box.t+1);
        for(let y=box.t;y<=box.b;y++)for(let x=a;x<=z;x++)if(ink(x,y))bars[y-box.t]++;
        const lines=runs(bars,0,bars.length-1);
        return lines.length===2&&lines[1][1]-lines[0][0]<width*.58&&
          lines.every(([p,q])=>Math.max(...bars.subarray(p,q+1))>=width*.84);
      });
    }
    function equationSystem({left,right,top,bottom,boxed,tag,axis}){
      if(tag||right<=left||bottom<=top)return null;
      const block=boxed?crop(left,right,top,bottom):{l,r,t,b,cols};
      if(!block)return null;
      const brace=leftBrace(block);
      let body=axis;
      if(brace||!axis){
        if(brace)left=brace.end+1;
        body=new Uint16Array(h);
        for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++)if(ink(x,y))body[y]++;
      }
      const gap=brace?Math.max(1,Math.floor(brace.width*.22)):2;
      const bands=runs(body,top,bottom,gap);
      if(bands.length<2||bands.length>8||bands.some(([a,z])=>z-a<5))return null;
      if(!brace&&!boxed&&bands.length<3)return null;
      const boxes=bands.map(([a,z])=>crop(left,right,a,z));
      if(boxes.some(v=>!v||v.r-v.l<v.b-v.t))return null;
      const starts=boxes.map(box=>box.l);
      const flush=Math.max(...starts)-Math.min(...starts)<=(brace?brace.width*.4:(bottom-top)*.03);
      if(!brace&&(!flush||!boxes.every(hasEquals)))return null;
      return {braced:!!brace,boxed,boxes,flush};
    }
    // A frame and a curly stem can look like three table rulings. Test
    // their shape while the original column projections are still intact.
    const area=braceArea();
    const bounds=area?.boxed?area:faintFrame()||area;
    const system=bounds&&equationSystem(bounds);
    if(system)return {boxes:[photo],columns:1,table:false,crop,system};
    const annotation=area&&!vertical.length?captions(area):null;
    for(const [a,z] of horizontal)rows.fill(0,a,z+1);
    for(const [a,z] of vertical)cols.fill(0,a,z+1);
    if(vertical.length){
      for(let y=t;y<=b;y++)if(rows[y]){
        rows[y]=0;
        for(let x=l;x<=r;x++)if(cols[x]&&ink(x,y))rows[y]++;
      }
    }
    const single={boxes:[photo],columns:1,table:false,crop,annotation};
    const inkBands=runs(rows,t,b,2);
    const lines=inkBands.filter(([a,z])=>z-a>=3);
    if(lines.length<2)return single;
    if(lines.length>24){
      if(forced)throw Error('表格较长，请分成每次不超过 24 行的截图。');
      return single;
    }
    const heights=lines.map(([a,z])=>z-a+1).sort((a,b)=>a-b);
    const em=heights[Math.floor(lines.length/2)];
    if(!forced&&lines.some(([a,z],i)=>z-a+1<em*.4||z-a+1>em*2.8||
       (i&&a-lines[i-1][1]<em*.18&&!horizontal.length)))return single;
    const bands=lines.map(([a,z])=>crop(l,r,a,z));
    if(bands.some(v=>!v))return single;
    // Do not cut through a fraction bar, a detached dot or a matrix.
    // Any ignored band or ruling disables independent equation crops.
    const equations=lines.length===inkBands.length&&lines.length<=8&&!horizontal.length&&!vertical.length&&
      bands.every((box,i)=>{
        const ht=box.b-box.t+1;
        return ht>=8&&ht>=em*.6&&ht<=em*1.7&&box.r-box.l+1>=2*ht&&
          (!i||box.t-bands[i-1].b-1>=Math.max(5,.45*em));
      });
    const multiline={boxes:bands,columns:1,table:false,crop,equations,annotation};
    // Project every row onto the same x axis. Column boundaries are shared
    // whitespace bands. A missing cell cannot shift the rest of its row.
    const coverage=new Uint16Array(w);
    for(const band of bands)for(let x=band.l;x<=band.r;x++)if(band.cols[x])coverage[x]++;
    const minGap=Math.max(3,Math.floor(em*(forced ? .5 : lines.length===2?1.45:.95)));
    const blocks=runs(coverage,l,r,minGap-1);
    let splits=blocks.slice(1).map(([a],k)=>(blocks[k][1]+a)>>1);
    if(vertical.length){
      const cuts=vertical.map(([a,z])=>(a+z)>>1).filter(x=>x>l+em*.3&&x<r-em*.3);
      if(cuts.length)splits=cuts;
    }
    if(splits.length===0)return multiline;
    if(splits.length>=8||lines.length*(splits.length+1)>128){
      if(forced)throw Error('表格过大，请将截图分成最多 8 列、128 格的小表。');
      return multiline;
    }
    const edges=[l-1,...splits,r],columns=edges.length-1;
    const boxes=[],slots=[],occupancy=new Array(columns).fill(0);
    let complete=0;
    for(const [a,z] of lines){
      let filled=0;
      for(let i=0;i<columns;i++){
        const box=crop(edges[i]+1,edges[i+1],a,z);
        if(box){occupancy[i]++;filled++}
        slots.push(box?boxes.push(box)-1:-1);
      }
      if(filled>=2)complete++;
    }
    if(!forced&&!vertical.length&&(complete<Math.ceil(lines.length*.6)||
       occupancy.some(n=>n<Math.min(2,Math.ceil(lines.length*.5)))))return multiline;
    return {boxes,slots,columns,table:true,crop,em,annotation};
  }

  // PP-OCRv4 takes BGR planes at height 48. The normalized image is already
  // grayscale. Keep the affine map for locating characters in the source.
  function raster(box,pad=4,small=false){
    const height=48,lh=height-2*pad;
    const halo=small?1:0;
    const left=Math.max(0,box.l-halo),top=Math.max(0,box.t-halo);
    const sw=Math.min(box.w,box.r+halo+1)-left,sh=Math.min(box.h,box.b+halo+1)-top;
    const narrow=small&&(box.r-box.l+1)<=(box.b-box.t+1)*2.2;
    const gamma=small?(narrow ? .7:1.45):1;
    const bw=Math.max(2,Math.min(2048-2*pad,Math.round(sw*lh/sh)));
    const width=Math.max(320,Math.ceil((bw+2*pad)/8)*8);
    const c=document.createElement('canvas');c.width=bw+2*pad;c.height=height;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.imageSmoothingQuality=narrow?'low':'high';
    ctx.drawImage(box.src,left,top,sw,sh,pad,pad,bw,lh);
    const data=ctx.getImageData(0,0,c.width,c.height).data;
    const plane=width*height,input=new Float32Array(plane*3);
    for(let y=0;y<height;y++)for(let x=0;x<c.width;x++){
      const k=y*width+x;
      input[k]=input[k+plane]=input[k+2*plane]=2*(data[4*(y*c.width+x)]/255)**gamma-1;
    }
    return {input,position:x=>left+(x*width-pad)*sw/bw};
  }
  function literal(s){
    // Never interpolate a model's output as commands. Use full-width text
    // for controls lacking a portable text-mode equivalent in MathJax.
    const map={'\\':'＼','^':'＾','~':'～','{':'\\{','}':'\\}'};
    return '\\text{'+s.trim().replace(/[\\^~{}%$#&_]/g,c=>map[c]||'\\'+c)+'}';
  }
  function reliable(chars,mode){
    const zh=chars.filter(v=>han(v.c));
    if(mode==='text')return true;
    if(mode==='mixed'||mode==='table')return zh.some(v=>v.p>.35);
    const strong=zh.filter(v=>v.p>.80);
    return strong.length>=2||strong.some(v=>v.p>.97&&!/[一二十入人口工八丨〇大小了、王上下]/u.test(v.c));
  }

  // CTC peaks give approximate character locations. Snap each change of
  // script to the nearest real whitespace, favouring a wide margin.
  function divide(box,chars,crop){
    const ht=box.b-box.t+1;
    const spans=runs(box.cols,box.l,box.r);
    const gaps=spans.slice(1).map(([x],i)=>({x:(spans[i][1]+x)/2,w:x-spans[i][1]-1}));
    const symbols=chars.filter(v=>!spaces(v.c));
    const groups=[];
    for(let index=0;index<symbols.length;index++){
      const v=symbols[index];
      // PP-OCR often reads a small math subscript as Chinese full stop.
      // Keep isolated punctuation with the original formula image.
      const text=han(v.c)||(punct(v.c)&&v.p>.55&&
        (groups.at(-1)?.text||(/[（《“‘]/u.test(v.c)&&han(symbols[index+1]?.c||''))));
      if(groups.at(-1)?.text!==text)groups.push({text,items:[]});
      groups.at(-1).items.push(v);
    }
    function cut(a,b){
      const target=(a.x+b.x)/2;
      let x=target,best=Infinity;
      for(const g of gaps){
        if(g.x<a.x-.1*ht||g.x>b.x+.1*ht)continue;
        const score=Math.abs(g.x-target)-Math.min(g.w,ht*.6)*.48;
        if(score<best){best=score;x=g.x}
      }
      return Math.floor(x);
    }
    let left=box.l;
    const parts=[];
    const math=(a,z)=>{
      const part=crop(a,z,box.t,box.b);
      if(part)parts.push({math:part});
    };
    for(let i=0;i<groups.length;i++){
      const group=groups[i],items=group.items,first=items[0],last=items.at(-1);
      const right=i+1===groups.length?box.r:cut(last,groups[i+1].items[0]);
      if(group.text){
        // If CTC omitted a leading or trailing mathematical expression,
        // recover the pixels outside the span occupied by the text.
        if(i===0&&first.x-box.l>ht*1.12)math(box.l,cut({x:first.x-ht},first));
        parts.push({text:items.map(v=>v.c).join('')});
        if(right===box.r&&box.r-last.x>ht*1.12)math(cut(last,{x:last.x+ht})+1,box.r);
      }else if(i>0&&first.c==='='&&first.p>.93&&items.length>1){
        const edge=cut(first,items[1]);
        // An equals sign at the start of a short cropped expression may
        // otherwise be interpreted as an overline above a minus sign.
        const eq=crop(left,edge,box.t,box.b);
        if(eq&&eq.r-eq.l>(eq.b-eq.t)*1.65){
          parts.push({operator:'='});
          math(edge+1,right);
        }else math(left,right);
      }else math(left,right);
      left=right+1;
    }
    return parts;
  }

  function prepare(photo,mode){
    const regions=layout(photo,mode==='table');
    regions.views=regions.boxes.map(b=>raster(b,4,regions.table&&b.b-b.t<10));
    if(regions.annotation&&mode!=='text'){
      const {labels,tag}=regions.annotation;
      regions.captionViews=labels.map(b=>raster(b));
      if(tag)regions.captionViews.push(raster(tag));
    }
    return regions;
  }
  function equationNumber(chars){
    if(!chars?.length||chars.some(v=>v.p<.75))return null;
    const text=chars.map(v=>v.c).join('').normalize('NFKC').replace(/\s/g,'');
    return /^\(\d{1,5}(?:[.-]\d{1,5}){0,3}[a-zA-Z]?\)$/.test(text)?text:null;
  }
  function readCaptions(boxes,lines){
    if(!boxes||!lines.length||lines.length!==boxes.length)return null;
    const result=[];
    for(const [i,chars] of lines.entries()){
      const symbols=chars.filter(v=>!spaces(v.c)),box=boxes[i];
      const aspect=(box.r-box.l+1)/(box.b-box.t+1);
      if(symbols.length<2||symbols.some(v=>!han(v.c)||v.p<.8)||
         aspect<symbols.length*.65||aspect>symbols.length*1.6)return null;
      result.push(literal(symbols.map(v=>v.c).join('')));
    }
    return result;
  }

  // Read a TeX group as a unit. The model may put multiple nested
  // formatting commands inside a single misrecognized caption.
  function labelBraces(tex,labels,bare=false){
    function groupEnd(i){
      if(tex[i]!=='{')return -1;
      let depth=1;
      while(++i<tex.length){
        if(tex[i]==='\\'){i++;continue}
        if(tex[i]==='{')depth++;
        if(tex[i]==='}'&&--depth===0)return i+1;
      }
      return -1;
    }
    const marks=[...tex.matchAll(/\\underbrace\s*(?=\{)/g)];
    if(!marks.length||marks.length!==labels.length)return null;
    let out='',cursor=0;
    for(const [i,mark] of marks.entries()){
      if(mark.index<cursor)return null;
      const end=groupEnd(mark.index+mark[0].length);
      if(end<0)return null;
      if(tex[end]!=='_'){
        // A crop ending at the tips can produce a brace with no subscript.
        if(!bare)return null;
        out+=tex.slice(cursor,end)+'_{'+labels[i]+'}';
        cursor=end;
        continue;
      }
      const start=end+1;
      out+=tex.slice(cursor,start)+'{'+labels[i]+'}';
      cursor=tex[start]==='{'?groupEnd(start):/[a-zA-Z0-9]/.test(tex[start]||'')?start+1:-1;
      if(cursor<0)return null;
    }
    return out+tex.slice(cursor);
  }
  function gridInfo(regions,lines){
    const {boxes,columns,slots}=regions;
    const text=lines.map(chars=>chars.map(v=>v.c).join('').trim());
    const descriptors=[];
    for(let j=0;j<columns;j++){
      const ids=slots.filter((id,k)=>k>=columns&&k%columns===j&&id>=0);
      const chinese=ids.filter(id=>han(text[id])).length;
      // A column of upright alphanumeric labels (e.g. B1, B2) should not
      // be interpreted as a sequence of decorated mathematical glyphs.
      const codes=ids.filter(id=>/^[A-Z]{1,3}\d{1,3}$/.test(text[id])&&
        boxes[id].b-boxes[id].t+1<=regions.em*1.05&&flatLabel(boxes[id]));
      descriptors.push({words:chinese>ids.length/2,labels:codes.length>=2&&
        codes.length>=ids.length*.3&&chinese<ids.length/2});
    }
    return {text,descriptors};
  }

  function flatLabel(box){
    const spans=runs(box.cols,box.l,box.r);
    // Italic bases often overlap their subscripts horizontally. Compare
    // the outer thirds even when there isn't a clear vertical gap.
    if(spans.length<2){
      const margin=Math.floor((box.r-box.l)*.35);
      spans.splice(0,1,[box.l,box.l+margin],[box.r-margin,box.r]);
    }
    const data=box.src.getContext('2d').getImageData(box.l,box.t,box.r-box.l+1,box.b-box.t+1).data;
    const bounds=([x0,x1])=>{
      let start=box.b,end=box.t;
      for(let x=x0;x<=x1;x++)for(let y=box.t;y<=box.b;y++){
        if(data[4*((y-box.t)*(box.r-box.l+1)+x-box.l)]<177){
          start=Math.min(y,start);end=Math.max(y,end);
        }
      }
      return [start,end];
    };
    const a=bounds(spans[0]),z=bounds(spans.at(-1)),tol=Math.max(1,(box.b-box.t)*.2);
    return Math.abs(a[0]-z[0])<=tol&&Math.abs(a[1]-z[1])<=tol;
  }

  // Use local, redundant evidence only. Never fill an empty cell or infer
  // an operator from the preceding row. Flag every changed cell for review.
  function checkScripts(cells,columns,labels,readings,review){
    const simple=/^([+-]?[A-Za-z])_(?:\{([a-zA-Z0-9]+)\}|([A-Za-z0-9]))$/;
    const form=(base,s)=>base+'_'+(s.length===1?s:'{'+s+'}');
    const shape=s=>s.replace(/[Il1|\[\]]/g,'1').replace(/[Oo0]/g,'0').toUpperCase();
    function adjust(i,s){
      if(cells[i]!==s){cells[i]=s;review.add(i)}
    }
    for(let c=0;c<columns;c++){
      const counts=new Map();
      for(let i=columns+c;i<cells.length;i+=columns){
        const m=cells[i].match(simple);
        if(!m||!/^\d$/.test(m[2]||m[3]))continue;
        const key=m[1].slice(-1);
        counts.set(key,(counts.get(key)||0)+1);
      }
      for(let i=columns+c;i<cells.length;i+=columns){
        const m=cells[i].match(/^(?:\^\{([+-])\s*([a-zA-Z])\}|([+-]?)([a-zA-Z]))_([Il\d])$/);
        if(!m)continue;
        const base=m[2]||m[4],sign=m[1]||m[3]||'',digit=m[5].replace(/[Il]/,'1');
        const other=readings[i]?.toLowerCase();
        if((counts.get(base)||0)>=2&&other===(sign+base+digit).toLowerCase())
          adjust(i,form(sign+base,digit));
      }
    }
    for(const [i,label] of labels){
      const start=i-i%columns,peers=[];
      for(let j=start;j<start+columns;j++){
        const m=cells[j].match(simple);
        if(m)peers.push({j,base:m[1],sub:m[2]||m[3]});
      }
      if(peers.length<2||!peers.every(p=>shape(p.sub)===shape(label)))continue;
      // Match only identifiers corroborated by at least two subscripts.
      // A letter-digit pattern in other labels helps separate I, l and 1.
      const candidates=[label,...peers.map(p=>p.sub)];
      const numbered=candidates.filter(v=>/^[A-Z]{1,3}\d{1,3}$/.test(v));
      let code;
      if(numbered.length&&numbered.every(v=>v===numbered[0]))code=numbered[0];
      else if(peers.every(p=>p.sub===peers[0].sub))code=peers[0].sub;
      else if(peers.some(p=>p.sub===label))code=label;
      if(!numbered.length&&/^[1I\[l|]\d$/.test(label)&&peers.every(p=>p.sub.startsWith('I'))){
        code='I'+label[1];
      }
      if(code){
        adjust(i,literal(code));
        for(const p of peers)adjust(p.j,form(p.base,code));
      }else review.add(i);
    }
  }

  function plan(regions,lines,mode){
    const {boxes,views,crop,table}=regions,columns=regions.columns||1;
    if(!lines.some(v=>reliable(v,mode))&&!(table&&mode==='table'))return null;
    const slots=regions.slots||boxes.map((_,i)=>i);
    const {text,descriptors}=table?gridInfo(regions,lines):{};
    const maths=[],mathSlots=[],review=new Set(),labels=new Map();
    const cells=slots.map((id,i)=>{
      if(id<0)return [];
      const box=boxes[id],chars=lines[id].map(v=>({...v,x:views[id].position(v.x)}));
      if(mode==='text'){
        const s=chars.map(v=>v.c).join('').trim();
        return s?[{text:s}]:[];
      }
      if(table){
        const col=descriptors[i%columns],s=text[id];
        const avg=chars.reduce((a,v)=>a+v.p,0)/Math.max(chars.length,1);
        if(box.b-box.t<9||avg<.65)review.add(i);
        if(i>=columns&&col.labels&&/^[0-9A-Za-z|\[\]]{1,7}$/.test(s)&&flatLabel(box)){
          labels.set(i,s);
          return [{text:s}];
        }
        if(i>=columns&&/^[A-Za-z]$/.test(s)&&avg>.95&&
           box.r-box.l<=1.25*(box.b-box.t+1)&&runs(box.cols,box.l,box.r).length===1)
          return [{operator:s}];
        if((col.words||i<columns)&&han(s)&&/^[\p{Script=Han}\s，。：、（）]+$/u.test(s))
          return [{text:s}];
        if(!reliable(chars,mode)&&/^[+-]?\d+(?:[.,]\d+)?$/.test(s)&&avg>.97&&flatLabel(box)&&!col.labels)
          return [{operator:s}];
      }
      if(!reliable(chars,mode))return [{math:box}];
      return divide(box,chars,crop);
    });
    if(!cells.some(cell=>cell.some(p=>p.text))&&!(table&&mode==='table'))return null;
    const chunks=cells.map((parts,slot)=>parts.map(p=>{
      if(p.text)return literal(p.text);
      if(p.operator)return p.operator;
      mathSlots.push(slot);
      return maths.push(p.math)-1;
    }));
    if(maths.length>64)throw Error('公式片段超过 64 个，请分开截图。');
    function rows(values,separator){
      const out=[];
      for(let i=0;i<values.length;i+=columns)out.push(values.slice(i,i+columns).join(separator));
      return out;
    }
    const align=table?descriptors.map(d=>d.words?'l':'c').join(''):'l';
    function join(values){
      const rendered=chunks.map(parts=>parts.map(k=>typeof k==='number'?values[k]:k).join(' '));
      if(rendered.length===1)return rendered[0];
      if(table){
        for(let i=0;i<rendered.length;i++){
          if(!labels.has(i))rendered[i]=rendered[i]
            .replace(/_\{\s*([A-Za-z0-9](?:\s*[A-Za-z0-9])*)\s*\}/g,(_,s)=>'_{'+s.replace(/\s/g,'')+'}')
            .replace(/^([+-])\s+(?=[a-zA-Z\\])/,'$1');
        }
        if(mode!=='text')checkScripts(rendered,columns,labels,slots.map(id=>text[id]),review);
      }
      return '\\begin{array}{'+align+'}\n'+rows(rendered,' & ').join(' \\\\\n')+'\n\\end{array}';
    }
    const plain=mode==='text'?rows(cells.map(cell=>cell[0]?.text||''),'\t').join('\n'):null;
    const grid=table?{columns,rows:slots.length/columns,review,mathSlots,small:regions.em<=10,
      rects:slots.map(id=>id<0?null:[boxes[id].l,boxes[id].t,boxes[id].r,boxes[id].b])}:null;
    return {maths,join,plain,grid};
  }
  return {prepare,plan,literal,layout,readCaptions,labelBraces,equationNumber};
})();
