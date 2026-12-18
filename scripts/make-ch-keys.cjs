'use strict';
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const [source, destination] = process.argv.slice(2);
const model = fs.readFileSync(source);

// In the SHA-256-pinned RapidOCR PP-OCRv4 graph, the final ONNX metadata
// entry is the string "character". Read its protobuf value, preserving all
// UTF-8 bytes, punctuation, and line breaks. No external dictionary required.
const key = Buffer.from('\x0a\x09character\x12');
const offset = model.lastIndexOf(key);
if (offset < 0) throw Error('Missing ONNX character metadata');
let pos = offset + key.length;
let length = 0;
for (let shift = 0; ; shift += 7) {
  if (shift > 28 || pos >= model.length) throw Error('Invalid dictionary length');
  const byte = model[pos++];
  length += (byte & 127) * 2 ** shift;
  if (!(byte & 128)) break;
}
const keys = model.subarray(pos, pos + length);
const sha256 = createHash('sha256').update(keys).digest('hex');
if (keys.length !== length || sha256 !== '28b2362ad4ab2dc38769aa72feb535e3a9ddb3fd2a7585a05920e6393b1dc7f7') {
  throw Error('Unexpected PP-OCRv4 character dictionary');
}
// This is the original 6,623-line list. The decoder adds CTC blank and space.
fs.writeFileSync(destination, keys);
