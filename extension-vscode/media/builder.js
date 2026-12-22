'use strict';
const vscode = acquireVsCodeApi();
const $ = (id) => document.getElementById(id);
const elements = {}; // texte saisi pour chaque partie
let image = '';
let shown = 'header';

function busy(on) {
  $('generate').disabled = on;
  $('stop').hidden = !on;
}

$('section').onchange = () => {
  elements[shown] = $('elements').value;
  shown = $('section').value;
  $('elements').value = elements[shown] || '';
};

// L'image est réduite à 1024 px et convertie en JPEG pour rester légère.
$('file').onchange = () => {
  const file = $('file').files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const g = canvas.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.drawImage(img, 0, 0, canvas.width, canvas.height);
      image = canvas.toDataURL('image/jpeg', 0.85);
      $('mockup').src = image;
      $('mockup').hidden = false;
    };
    img.onerror = () => { $('status').textContent = 'Image illisible.'; };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
};

$('generate').onclick = () => {
  busy(true);
  vscode.postMessage({
    type: 'generate', kind: $('kind').value, description: $('description').value.trim(),
    section: $('section').value, elements: $('elements').value.trim(), image,
  });
};
$('stop').onclick = () => vscode.postMessage({ type: 'stop' });

window.addEventListener('message', ({ data: m }) => {
  if (m.type !== 'status') return;
  $('status').textContent = m.text;
  busy(!m.done);
});
