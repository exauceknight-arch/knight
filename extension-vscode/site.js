'use strict';

const SECTIONS = {
  header: { tag: 'header', label: 'en-tête' },
  body: { tag: 'main', label: 'corps' },
  footer: { tag: 'footer', label: 'pied de page' },
};

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const htmlMarks = (s) => [`<!-- ${s}:debut -->`, `<!-- ${s}:fin -->`];
const cssMarks = (s) => [`/* ${s}:debut */`, `/* ${s}:fin */`];

function skeleton(title) {
  const css = Object.keys(SECTIONS).map((s) => cssMarks(s).join('\n')).join('\n');
  const html = Object.keys(SECTIONS).map((s) => htmlMarks(s).join('\n')).join('\n\n');
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; }
img { max-width: 100%; }
${css}
</style>
</head>
<body>

${html}

</body>
</html>
`;
}

function between(page, [start, end]) {
  const a = page.indexOf(start);
  const b = page.indexOf(end);
  if (a < 0 || b < a) throw new Error(`Repère « ${start} » introuvable dans index.html.`);
  return { from: a + start.length, to: b };
}

const currentSection = (page, section) => {
  const h = between(page, htmlMarks(section));
  const c = between(page, cssMarks(section));
  return { html: page.slice(h.from, h.to).trim(), css: page.slice(c.from, c.to).trim() };
};

function replace(page, marks, content) {
  const { from, to } = between(page, marks);
  return `${page.slice(0, from)}\n${content}\n${page.slice(to)}`;
}

const applySection = (page, section, { html, css }) =>
  replace(replace(page, cssMarks(section), css), htmlMarks(section), html);

/** Extrait le HTML et le CSS de la réponse du modèle. */
function parseSection(reply, section) {
  const block = (lang) => reply.match(new RegExp('```' + lang + '[^\\n]*\\n([\\s\\S]*?)```', 'i'))?.[1].trim();
  const { tag } = SECTIONS[section];
  const raw = block('html');
  const element = raw?.match(new RegExp(`<${tag}[\\s>][\\s\\S]*</${tag}>`, 'i'))?.[0];
  if (!element) throw new Error(`Le modèle n'a pas renvoyé de bloc <${tag}>. Réessayez.`);
  return {
    html: element.replace(/<script\b[\s\S]*?<\/script>/gi, ''),
    css: (block('css') || '').replace(/<\/style/gi, ''),
  };
}

function sectionMessages({ kind, description, section, elements, current, image }) {
  const { tag, label } = SECTIONS[section];
  const text = [
    `Projet : ${kind}. ${description}`,
    `Écris uniquement ${label} de la page (balise <${tag}>).`,
    `Éléments demandés : ${elements || 'ceux que montre la maquette'}`,
    image ? `La maquette jointe montre la page entière : reproduis la disposition et les couleurs de sa partie « ${label} ».` : '',
    current.html ? `Version actuelle à modifier :\n\`\`\`html\n${current.html}\n\`\`\`\n\`\`\`css\n${current.css}\n\`\`\`` : '',
  ].filter(Boolean).join('\n');
  return [
    {
      role: 'system',
      content: 'Tu écris du HTML et du CSS simples et adaptés aux téléphones. Réponds avec exactement un bloc ```html ' +
        `(une seule balise <${tag}>) puis un bloc \`\`\`css dont chaque sélecteur commence par « ${tag} ». ` +
        'Pas de JavaScript. Les liens ont href="#" et les images sont remplacées par des cadres de couleur : ' +
        'l\'utilisateur les ajoutera plus tard.',
    },
    { role: 'user', content: image ? [{ type: 'text', text }, { type: 'image_url', image_url: { url: image } }] : text },
  ];
}

module.exports = { SECTIONS, skeleton, currentSection, applySection, parseSection, sectionMessages };
