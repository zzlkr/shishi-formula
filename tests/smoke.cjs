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

async function checkOCR() {
  let reply;
  const worker = {
    self: { location: pathToFileURL(file('ocr.js')) },
    URL, TextDecoder, Float32Array, BigInt64Array, Uint8Array,
    importScripts(name) {
      assert.equal(name, './ort.wasm.min.js');
      worker.ort = require(file('ort.wasm.min.js'));
    },
    async fetch(name) {
      assert.ok(['vocab.json', 'encoder_model.onnx', 'decoder_model_merged.onnx'].includes(name));
      return new Response(fs.readFileSync(file(name)));
    },
    onmessage: null,
    postMessage(message) { reply = message; }
  };
  run('ocr.js', worker);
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
