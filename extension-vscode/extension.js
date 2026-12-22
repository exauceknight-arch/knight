'use strict';
const vscode = require('vscode');
const crypto = require('crypto');
const { streamChat } = require('./api');
const { SiteBuilder } = require('./builder');

const SYSTEM = 'Tu es un assistant de programmation. Réponds dans la langue de l\'utilisateur. ' +
  'Mets toujours le code dans des blocs ``` avec le nom du langage.';
const KEY = 'knightChat.apiKey';

class ChatView {
  constructor(context) {
    this.context = context;
    this.history = [];
    this.view = undefined;
    this.abort = undefined;
  }

  resolveWebviewView(view) {
    this.view = view;
    const media = vscode.Uri.joinPath(this.context.extensionUri, 'media');
    view.webview.options = { enableScripts: true, localResourceRoots: [media] };
    view.webview.onDidReceiveMessage((m) => this.onMessage(m));
    view.onDidDispose(() => { this.abort?.abort(); this.view = undefined; });
    view.webview.html = this.html(view.webview, media);
  }

  html(webview, media) {
    const nonce = crypto.randomBytes(16).toString('base64');
    const css = webview.asWebviewUri(vscode.Uri.joinPath(media, 'chat.css'));
    const js = webview.asWebviewUri(vscode.Uri.joinPath(media, 'chat.js'));
    return `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
<link rel="stylesheet" href="${css}"></head><body>
<div id="log"></div>
<form id="form">
  <textarea id="input" rows="3" placeholder="Posez votre question… (Entrée pour envoyer)"></textarea>
  <label><input type="checkbox" id="withFile"> Joindre le fichier ouvert</label>
  <div class="row"><button type="submit" id="send">Envoyer</button><button type="button" id="stop" hidden>Arrêter</button></div>
</form>
<script nonce="${nonce}" src="${js}"></script></body></html>`;
  }

  post(message) { this.view?.webview.postMessage(message); }

  async onMessage(m) {
    if (m.type === 'ready') {
      this.post({ type: 'restore', history: this.history, busy: !!this.abort });
      if (this.pending) { const p = this.pending; this.pending = undefined; await this.ask(p.text, p.context); }
    } else if (m.type === 'ask') {
      await this.ask(m.text, m.withFile ? fileContext() : '');
    } else if (m.type === 'stop') {
      this.abort?.abort();
    } else if (m.type === 'insert') {
      const editor = vscode.window.activeTextEditor;
      if (!editor) return vscode.window.showWarningMessage('Ouvrez d\'abord un fichier.');
      await editor.edit((e) => e.replace(editor.selection, m.code));
    } else if (m.type === 'copy') {
      await vscode.env.clipboard.writeText(m.code);
    }
  }

  async ask(text, context) {
    if (!text.trim() || this.abort) return;
    const abort = this.abort = new AbortController();
    const user = { role: 'user', content: context ? `${text}\n\n${context}` : text, shown: text };
    this.history.push(user);
    const reply = { role: 'assistant', content: '' };
    this.post({ type: 'user', text });
    this.post({ type: 'start' });
    try {
      const config = vscode.workspace.getConfiguration('knightChat');
      const messages = [{ role: 'system', content: SYSTEM },
        ...this.history.map(({ role, content }) => ({ role, content }))];
      const stream = streamChat({
        baseUrl: config.get('baseUrl'),
        model: config.get('model'),
        apiKey: await this.context.secrets.get(KEY),
        messages,
        signal: abort.signal,
      });
      this.history.push(reply);
      for await (const delta of stream) {
        if (this.abort !== abort) return;
        reply.content += delta;
        this.post({ type: 'delta', text: delta });
      }
    } catch (err) {
      if (!abort.signal.aborted) this.post({ type: 'error', text: err.cause?.message || err.message });
    }
    if (this.abort !== abort) return;
    // Un échange sans réponse ne doit pas rester dans l'historique envoyé au modèle.
    if (!reply.content) this.history = this.history.filter((x) => x !== user && x !== reply);
    this.abort = undefined;
    this.post({ type: 'end' });
  }

  newChat() {
    this.abort?.abort();
    this.abort = undefined;
    this.history = [];
    this.post({ type: 'restore', history: [], busy: false });
  }

  async askAboutSelection(instruction) {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.selection.isEmpty) return;
    const context = codeBlock(editor.document, editor.document.getText(editor.selection));
    if (this.view) {
      this.view.show(true);
      await this.ask(instruction, context);
    } else {
      this.pending = { text: instruction, context };
      await vscode.commands.executeCommand('knightChat.view.focus');
    }
  }
}

function codeBlock(document, code) {
  return `Fichier ${vscode.workspace.asRelativePath(document.uri)} :\n\`\`\`${document.languageId}\n${code}\n\`\`\``;
}

function fileContext() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) return '';
  return codeBlock(editor.document, editor.document.getText().slice(0, 60000));
}

function activate(context) {
  const chat = new ChatView(context);
  const command = (name, fn) => vscode.commands.registerCommand(`knightChat.${name}`, fn);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('knightChat.builder', new SiteBuilder(context),
      { webviewOptions: { retainContextWhenHidden: true } }),
    vscode.window.registerWebviewViewProvider('knightChat.view', chat,
      { webviewOptions: { retainContextWhenHidden: true } }),
    command('setApiKey', async () => {
      const key = await vscode.window.showInputBox({
        prompt: 'Collez votre clé API (laissez vide pour la supprimer)', password: true, ignoreFocusOut: true,
      });
      if (key === undefined) return;
      if (key.trim()) await context.secrets.store(KEY, key.trim());
      else await context.secrets.delete(KEY);
      vscode.window.showInformationMessage(key.trim() ? 'Clé API enregistrée.' : 'Clé API supprimée.');
    }),
    command('newChat', () => chat.newChat()),
    command('explain', () => chat.askAboutSelection('Explique ce code simplement.')),
    command('fix', () => chat.askAboutSelection('Trouve les erreurs de ce code et propose une version corrigée.')),
  );
}

module.exports = { activate, deactivate() {} };
