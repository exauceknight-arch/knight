'use strict';
const vscode = acquireVsCodeApi();
const $ = (id) => document.getElementById(id);
const log = $('log');
let current; // bulle de réponse en cours
let raw = '';

function button(label, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.onclick = onClick;
  return b;
}

// Rendu sans innerHTML : la réponse du modèle n'est jamais interprétée comme du HTML.
function render(el, text) {
  el.textContent = '';
  text.split(/^[ \t]*```/m).forEach((part, i) => {
    if (i % 2 === 0) {
      if (part.trim()) el.append(Object.assign(document.createElement('p'), { textContent: part.trim() }));
      return;
    }
    const code = part.slice(part.indexOf('\n') + 1);
    const pre = document.createElement('pre');
    pre.textContent = code;
    const bar = document.createElement('div');
    bar.className = 'row';
    bar.append(
      button('Copier', () => vscode.postMessage({ type: 'copy', code })),
      button('Insérer dans le fichier', () => vscode.postMessage({ type: 'insert', code })),
    );
    el.append(pre, bar);
  });
}

function bubble(kind, text) {
  const el = document.createElement('div');
  el.className = `msg ${kind}`;
  render(el, text);
  log.append(el);
  el.scrollIntoView(false);
  return el;
}

function busy(on) {
  $('send').disabled = on;
  $('stop').hidden = !on;
}

window.addEventListener('message', ({ data: m }) => {
  if (m.type === 'restore') {
    log.textContent = '';
    current = undefined;
    for (const x of m.history) {
      const el = bubble(x.role, x.shown ?? x.content);
      if (x.role === 'assistant') { current = el; raw = x.content; }
    }
    busy(m.busy);
  } else if (m.type === 'user') {
    bubble('user', m.text);
  } else if (m.type === 'start') {
    raw = '';
    current = bubble('assistant', '…');
    busy(true);
  } else if (m.type === 'delta') {
    raw += m.text;
    render(current, raw);
    current.scrollIntoView(false);
  } else if (m.type === 'error') {
    bubble('error', m.text);
  } else if (m.type === 'end') {
    if (!raw) current?.remove();
    busy(false);
  }
});

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('input').value;
  if (!text.trim() || $('send').disabled) return;
  vscode.postMessage({ type: 'ask', text, withFile: $('withFile').checked });
  $('input').value = '';
});
$('input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('form').requestSubmit(); }
});
$('stop').onclick = () => vscode.postMessage({ type: 'stop' });
vscode.postMessage({ type: 'ready' });
