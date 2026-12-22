'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { readDeltas } = require('../api');

const collect = async (chunks) => {
  let out = '';
  for await (const d of readDeltas(chunks.map((c) => Buffer.from(c)))) out += d;
  return out;
};
const event = (content) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`;

test('assemble les morceaux, même coupés au milieu d\'une ligne', async () => {
  const all = event('Bon') + event('jour é') + 'data: [DONE]\n\n' + event('ignoré');
  const bytes = Buffer.from(all);
  const chunks = [...bytes].map((b) => Buffer.from([b]));
  assert.strictEqual(await collect(chunks), 'Bonjour é');
});

test('remonte les erreurs du serveur', async () => {
  await assert.rejects(collect(['data: {"error":{"message":"quota"}}\n']), /quota/);
});
