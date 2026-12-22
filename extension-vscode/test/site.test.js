'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { skeleton, currentSection, applySection, parseSection } = require('../site');

const reply = (tag, text) => `\`\`\`html\n<${tag}>${text}<script>x()</script></${tag}>\n\`\`\`\n\`\`\`css\n${tag} { color: red; }\n\`\`\``;

test('chaque partie se remplace sans toucher aux autres', () => {
  let page = applySection(skeleton('Chez <Mama>'), 'header', parseSection(reply('header', 'A $& B'), 'header'));
  page = applySection(page, 'footer', parseSection(reply('footer', 'Fin'), 'footer'));
  page = applySection(page, 'header', parseSection(reply('header', 'Nouveau'), 'header'));
  assert.strictEqual(currentSection(page, 'header').html, '<header>Nouveau</header>');
  assert.strictEqual(currentSection(page, 'footer').html, '<footer>Fin</footer>');
  assert.match(page, /Chez &lt;Mama&gt;/);
  assert.doesNotMatch(page, /<script/);
});

test('refuse une réponse inutilisable ou un fichier sans repères', () => {
  assert.throws(() => parseSection('désolé', 'body'), /<main>/);
  assert.throws(() => currentSection('<html></html>', 'body'), /introuvable/);
});
