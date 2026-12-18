'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const file = name => path.join(process.argv[2], name);
const run = (name, scope) => vm.runInNewContext(fs.readFileSync(file(name), 'utf8'), scope, {filename: name});

function checkConversion() {
  const page = { location: { origin: 'https://shishi.invalid' } };
  page.window = page;
  for (const name of ['config.js', 'import.js', 'linear.js', 'photo.js']) run(name, page);
  assert.ok(page.MathJax.tex.packages.includes('boldsymbol'));
  assert.equal(page.MathJax.loader.source['[tex]/boldsymbol'], page.location.origin + '/boldsymbol.js');
  assert.equal(page.LinearInput.toTex('(a+b)/c'), '\\frac{a+b}{c}');
  assert.equal(page.LinearInput.toTex('√(x²+y²)'), '\\sqrt{x^{2}+y^{2}}');

  // Two columns of synthetic RGBA pixels at the right edge of a crop.
  const data = new Uint8ClampedArray(2 * 10 * 4).fill(255);
  const src = { getContext: () => ({ getImageData: () => ({ data }) }) };
  const crop = { l: 0, r: 9, t: 0, b: 9, src };
  assert.equal(page.checkTrailingBar('|x|', crop), '|x|');
  assert.equal(page.checkTrailingBar('x|', crop), 'x');
  data.fill(0);
  assert.equal(page.checkTrailingBar('x|', crop), 'x|');
  console.log('OK - MathJax configuration, linear input and trailing delimiters');

  const blankRow=String.raw`\begin{array} { c } { x } \\ { \ } \\ { y } \end{array}`;
  assert.equal(page.compactTex(blankRow),'\\begin{array}{c}{x}\\\\{y}\\end{array}');
  assert.equal(page.removeSpacerRow('\\begin{array}{c}a\\\\{\\}\\\\b\\end{array}'),
    '\\begin{array}{c}a\\\\b\\end{array}');
  const multi='\\begin{array}{rc}x&y\\\\{\\ }\\\\z&w\\end{array}';
  assert.equal(page.removeSpacerRow(multi),multi);
  assert.equal(page.compactTex('{ \\ }'),'{'+'\\ '+'}');
  assert.equal(page.compactTex('\\text{a\\ b}'),'\\text{a\\ b}');
  assert.equal(page.compactTex('\\operatorname { c o s } x'),'\\cos x');
  assert.equal(page.compactTex('\\operatorname {custom} x'),'\\operatorname{custom} x');
  const matrix='\\left[\\begin{matrix}1&2\\\\3&4\\end{matrix}\\right]';
  assert.equal(page.compactTex('\\overset{\\ }{'+matrix+'}_{\\ _{\\ }}'),matrix);
  assert.equal(page.compactTex('\\overset{A}{'+matrix+'}_i'),'\\overset{A}{'+matrix+'}_i');
  assert.equal(page.alignedEquations(['x = 1','y = 2']),
    '\\begin{aligned}\nx &= 1 \\\\\ny &= 2\n\\end{aligned}');
  assert.equal(page.alignedEquations(['\\frac{a=b}{c}','x=2']),null);
  assert.equal(page.alignedEquations(['\\begin{matrix}a & b\\end{matrix}','x=2']),null);
  const system={braced:true,boxed:true,flush:true};
  assert.equal(page.alignedEquations(['x = 1','y = 2'],system),
    '\\boxed{\\left\\{\\begin{aligned}\n&x = 1 \\\\\n&y = 2\n\\end{aligned}\\right.}');
  assert.equal(page.alignedEquations(['x=1','\\boxed{y}=2'],system),null);
  assert.equal(page.alignedEquations(['x=1','y'],system),null);
  assert.equal(page.alignedEquations(['x=1','y=2'],{boxed:true,braced:false}),
    '\\boxed{\\begin{aligned}\nx &= 1 \\\\\ny &= 2\n\\end{aligned}}');
  assert.doesNotThrow(()=>page.LinearInput.toTex('▭(├{■(x&=1@y&=2)┤ )'));
  console.log('OK - control spaces, OCR spacers, function names and equation alignment');
}

// Draw 1 + 1 in a normalized RGB tensor. No image files, installed fonts or canvas.
function sample() {
  const plane = new Float32Array(384 * 384).fill(1);
  function rect(x, y, width, height) {
    for (let row = y; row < y + height; ++row) {
      const start = row * 384 + x;
      plane.fill(-1, start, start + width);
    }
  }
  rect(140, 179, 105, 27);
  rect(188, 75, 9, 235);
  for (const x of [69, 315]) {
    rect(x - 4, 20, 9, 344);
    rect(x - 27, 340, 55, 18);
    for (let y = 20; y <= 70; ++y) rect(x + Math.round(0.52 * (34 - y)) - 6, y, 12, 1);
  }
  const tensor = new Float32Array(3 * plane.length);
  for (let i = 0; i < 3; ++i) tensor.set(plane, i * plane.length);
  return tensor;
}

// One grayscale line, two glyphs (中 and 田) drawn without system fonts.
function textSample() {
  const line = new Float32Array(48 * 320);
  for (let y = 0; y < 48; y++) line.fill(1, y * 320, y * 320 + 96);
  function rect(x, y, w, h) {
    for (let r = y; r < y + h; r++) line.fill(-1, r * 320 + x, r * 320 + x + w);
  }
  for (const [d, top, bottom] of [[0, 12, 33], [46, 6, 40]]) {
    rect(d + 5, top, 35, 3);
    rect(d + 5, bottom - 3, 35, 3);
    rect(d + 5, top, 3, bottom - top + 1);
    rect(d + 37, top, 3, bottom - top + 1);
  }
  rect(21, 3, 3, 42);
  rect(51, 22, 35, 3);
  rect(67, 6, 3, 34);
  const result = new Float32Array(3 * line.length);
  for (let i = 0; i < 3; ++i) result.set(line, i * line.length);
  return result;
}

function checkNumberedBox(mixed){
  const w=264,h=87,data=new Uint8ClampedArray(4*w*h).fill(255);
  function ink(x,y,width,height){
    for(let r=y;r<y+height;r++)data.fill(0,4*(r*w+x),4*(r*w+x+width));
  }
  const src={getContext:()=>({getImageData:()=>({data})})};
  // The equation number, outside the rectangle, is the rightmost ink.
  ink(4,4,204,2);ink(4,81,204,2);ink(4,4,2,79);ink(206,4,2,79);
  ink(238,24,20,22);
  for(const x of [19,81,143]){
    ink(x+1,15,42,21);
    ink(x,43,44,3);ink(x+20,46,4,6);
    ink(x+4,58,36,16);
  }
  const {annotation:box}=mixed.layout({src,w,h,l:4,r:257,t:4,b:82});
  assert.equal(box.boxed,true);
  assert.equal(box.tag.l,238);
  assert.equal(box.math.b,51);
  assert.equal(box.labels.length,3);
  const read=s=>mixed.equationNumber(Array.from(s,c=>({c,p:.98})));
  assert.equal(read('（12）'),'(12)');
  assert.equal(read('(3.7a)'),'(3.7a)');
  assert.equal(read('(x + y)'),null);
  assert.equal(mixed.labelBraces('\\underbrace{x}+\\underbrace{y}_{}',['A','B'],true),
               '\\underbrace{x}_{A}+\\underbrace{y}_{B}');
  console.log('OK - frame, separate number, caption crops and bare braces');
}

function checkSystems(mixed){
  const w=140,h=103,data=new Uint8ClampedArray(w*h*4);
  const src={getContext:()=>({getImageData:()=>({data})})};
  function rect(x,y,width,height,gray=0){
    for(let i=y;i<y+height;i++)data.fill(gray,4*(i*w+x),4*(i*w+x+width));
  }
  function detect(shape,frame){
    data.fill(255);
    if(frame!==null){
      rect(2,2,136,1,frame);rect(2,100,136,1,frame);
      rect(2,2,1,99,frame);rect(137,2,1,99,frame);
    }
    // A boxed brace has three nearly solid columns, just like a ruled grid.
    for(let y=6;y<=96;y++){
      const dist=Math.abs(y-51),offset=shape==='brace'?Math.max(0,dist-41)-Math.max(0,4-dist):
          shape==='square'&&dist===45?4:0;
      if(shape)rect(14+offset,y,2,1);
    }
    for(const y of [9,30,52,76]){
      rect(24,y,17,12);rect(47,y+4,10,1);rect(47,y+7,10,1);
      rect(62,y,23,12);rect(102,y,20,y===76?18:12);
    }
    const box=frame!==null&&frame<177;
    const bounds=box?{l:2,r:137,t:2,b:100}:{l:shape?10:24,r:121,t:shape?6:9,b:shape?96:93};
    return mixed.layout({src,w,h,...bounds}).system;
  }
  for(const frame of [0,205,null]){
    const s=detect('brace',frame);
    assert.ok(s?.braced&&s.flush);
    assert.equal(s.boxed,frame!==null);
    assert.deepEqual(Array.from(s.boxes,p=>[p.l,p.t,p.b]),[[24,9,20],[24,30,41],[24,52,63],[24,76,93]]);
    const plain=detect(null,frame);
    assert.equal(plain.braced,false);
    assert.equal(plain.boxed,frame!==null);
  }
  for(const shape of ['square','bar'])assert.ok(!detect(shape,0)?.braced);
  console.log('OK - equation rows, tall left brace, faint and solid frames, negative controls');
}

function checkTable(mixed) {
  const page={window:{}};
  run('table-export.js',page);
  const {read}=page.window.TableExport;
  // Three aligned rows with a blank in the second, plus vertical/horizontal rules.
  const w=200,h=100,data=new Uint8ClampedArray(w*h*4).fill(255);
  function ink(x,y,width,height){
    for(let r=y;r<y+height;r++)data.fill(0,4*(r*w+x),4*(r*w+x+width));
  }
  for(let y=8;y<95;y+=32)for(let x=10;x<190;x+=50){
    if(y===40&&x===60)continue;
    ink(x,y,14,14);
  }
  const src={getContext:()=>({getImageData:()=>({data})})};
  const layout=()=>mixed.layout({l:0,r:w-1,t:0,b:h-1,w,h,src});
  let grid=layout();
  assert.equal(grid.columns,4);
  assert.equal(grid.slots.length,12);
  assert.equal(grid.slots[5],-1);
  for(const y of [0,32,64,99])ink(0,y,w,1);
  for(const x of [0,50,100,150,199])ink(x,0,1,h);
  grid=layout();
  assert.equal(grid.slots[5],-1);
  assert.equal(grid.boxes.length,11);
  const lines=['编号','区域','长度','宽度','左侧','+XA1','Y₁','右侧','中间','-XA2','Y₂']
    .map(t=>Array.from(t,(c,x)=>({c,x,p:.99})));
  grid.views=lines.map(()=>({position:x=>x}));
  const plan=mixed.plan(grid,lines,'smart');
  const tex=plan.join(['+ X_{A 1}','Y_{A 1}','- X_{A 2}','Y_{A 2}']);
  const table=read(tex);
  assert.equal(table.tsv,'编号\t区域\t长度\t宽度\r\n左侧\t\t+X_{A1}\tY_{A1}\r\n右侧\t中间\t-X_{A2}\tY_{A2}');
  assert.equal(table.html.match(/<td /g).length,12);
  const nested=read('\\begin{array}{cl}\\text{A \\& B} & \\begin{matrix}x & y \\\\ a & b\\end{matrix} \\\\ & a<b\\end{array}');
  assert.equal(nested.cells[0][0],'A & B');
  assert.equal(nested.cells.length,2);
  assert.ok(nested.html.includes('A &amp; B')&&nested.html.includes('a&lt;b'));
  assert.equal(read('\\begin{array}{cc}x&y&z\\end{array}'),null);
  console.log('OK - table layout, empty cells, subscripts, editable TSV and escaped HTML');
}

async function checkOCR() {
  let reply;
  const worker = {
    self: { location: pathToFileURL(file('ocr.js')) },
    URL, TextDecoder, Float32Array, BigInt64Array, Uint8Array,
    importScripts(name) {
      if (name === './chinese.js') return run('chinese.js', worker);
      assert.equal(name, './ort.wasm.min.js');
      worker.ort = require(file('ort.wasm.min.js'));
    },
    async fetch(name) {
      assert.ok(['vocab.json', 'encoder_model.onnx', 'decoder_model_merged.onnx', 'ch_rec.onnx', 'ch_keys.txt'].includes(name));
      return new Response(fs.readFileSync(file(name)));
    },
    onmessage: null,
    postMessage(message) { reply = message; }
  };
  run('ocr.js', worker);
  await worker.onmessage({ data: { kind: 'text', inputs: [textSample()] } });
  assert.equal(reply?.error, undefined);
  const chars = reply.lines[0];
  assert.equal(chars.map(v => v.c).join(''), '中田');
  assert.ok(chars[0].x < chars[1].x);
  console.log('OK - offline PP-OCRv4 inference and CTC dictionary');

  const mixed = vm.runInNewContext(fs.readFileSync(file('mixed.js'), 'utf8') + '\nMixedOCR');
  const box = {l:0, r:157, t:0, b:39, cols:Array.from({length:158}, (_, x) => x % 40 < 36 ? 1 : 0)};
  const regions = {boxes:[box], views:[{position:x=>x}], crop:(l,r)=>({l,r})};
  const line = Array.from('r。半径', (c,i)=>({c,x:i*40+18,p:.99}));
  const plan = mixed.plan(regions, [line], 'smart');
  assert.equal(plan.maths.length, 1);
  assert.ok(plan.maths[0].r >= 75 && plan.maths[0].r < 80);
  assert.equal(plan.join(['r_o']), 'r_o \\text{半径}');
  assert.equal(mixed.plan(regions,[line.slice(0,2)],'smart'),null);
  console.log('OK - mixed text boundaries and formula-only fallback');
  const eq='\\boxed{\\underbrace{\\frac{x}{y}}_{\\mathrm{a}\\mathrm{b}}-\\underbrace{y^2}_B}';
  const labels=mixed.readCaptions([{l:0,r:39,t:0,b:19},{l:56,r:95,t:0,b:19}],
    ['输入','输出'].map(word=>Array.from(word,c=>({c,p:.99}))));
  assert.equal(mixed.labelBraces(eq,labels),
    '\\boxed{\\underbrace{\\frac{x}{y}}_{\\text{输入}}-\\underbrace{y^2}_{\\text{输出}}}');
  assert.equal(mixed.labelBraces(eq,labels.slice(1)),null);
  assert.equal(mixed.labelBraces('\\underbrace{x}_{a',labels.slice(1)),null);
  assert.equal(mixed.readCaptions([{l:0,r:39,t:0,b:19}],[[{c:'a',p:.99},{c:'b',p:.99}]]),null);
  console.log('OK - Chinese underbrace captions, matching and nested label replacement');
  checkNumberedBox(mixed);
  checkSystems(mixed);
  checkTable(mixed);

  await worker.onmessage({ data: { inputs: [sample()] } });
  assert.equal(reply?.error, undefined);
  assert.equal(reply.result[0].tex.replace(/\s+/g, ''), '1+1');
  console.log('OK - offline ONNX inference recognized 1 + 1');
}

checkConversion();
checkOCR().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
