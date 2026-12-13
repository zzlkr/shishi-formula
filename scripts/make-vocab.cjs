'use strict';

// The worker decodes generated token IDs directly, without a tokenizer runtime.
const fs = require('node:fs');
const [input, output] = process.argv.slice(2);
const { model: { vocab } } = JSON.parse(fs.readFileSync(input, 'utf8'));
const tokens = Array(Object.keys(vocab).length);
for (const [token, id] of Object.entries(vocab)) {
  if (!Number.isInteger(id) || id < 0 || id >= tokens.length || tokens[id] !== undefined) {
    throw new Error('Invalid token ID in the Pix2Text vocabulary');
  }
  tokens[id] = token;
}
fs.writeFileSync(output, JSON.stringify(tokens));
