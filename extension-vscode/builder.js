'use strict';
const vscode = require('vscode');
const crypto = require('crypto');
const { streamChat } = require('./api');
const site = require('./site');

class SiteBuilder {
  constructor(context) {
    this.context = context;
    this.view = undefined;
    this.preview = undefined;
    this.abort = undefined;
  }

  resolveWebviewView(view) {
    this.view = view;
    const media = vscode.Uri.joinPath(this.context.extensionUri, 'media');
    view.webview.options = { enableScripts: true, localResourceRoots: [media] };
    view.webview.onDidReceiveMessage((m) => this.onMessage(m));
    view.onDidDispose(() => { this.abort?.abort(); this.view = undefined; });
    const nonce = crypto.randomBytes(16).toString('base64');
    const uri = (f) => view.webview.asWebviewUri(vscode.Uri.joinPath(media, f));
    view.webview.html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src ${view.webview.cspSource}; script-src 'nonce-${nonce}';">
<link rel="stylesheet" href="${uri('chat.css')}"></head><body class="builder">
<label>1. Que voulez-vous faire ?
  <select id="kind"><option>Site de restaurant</option><option>Site web vitrine</option><option>Blog</option><option>Boutique</option><option>Autre</option></select></label>
<label>Nom et précisions<textarea id="description" rows="2" placeholder="Ex. : Chez Mama, cuisine congolaise, couleurs vert et or"></textarea></label>
<label>2. Votre maquette (image)<input type="file" id="file" accept="image/png,image/jpeg,image/webp"></label>
<img id="mockup" alt="Maquette" hidden>
<label>3. Partie à coder
  <select id="section"><option value="header">En-tête (header)</option><option value="body">Corps (body)</option><option value="footer">Pied de page (footer)</option></select></label>
<label>Éléments à mettre dans cette partie<textarea id="elements" rows="3" placeholder="Ex. : logo à gauche, menu Accueil / Plats / Contact"></textarea></label>
<div class="row"><button type="button" id="generate">Coder cette partie</button><button type="button" id="stop" hidden>Arrêter</button></div>
<p id="status" role="status"></p>
<script nonce="${nonce}" src="${uri('builder.js')}"></script></body></html>`;
  }

  status(text, done) { this.view?.webview.postMessage({ type: 'status', text, done }); }

  async onMessage(m) {
    if (m.type === 'stop') return this.abort?.abort();
    if (m.type !== 'generate' || this.abort || !Object.hasOwn(site.SECTIONS, m.section)) return;
    const abort = this.abort = new AbortController();
    const { label } = site.SECTIONS[m.section];
    try {
      this.status(`Écriture : ${label}…`);
      const root = vscode.workspace.workspaceFolders?.[0]?.uri;
      if (!root) throw new Error('Ouvrez d\'abord un dossier : menu Fichier → Ouvrir le dossier.');
      const folder = vscode.Uri.joinPath(root, 'mon-site');
      const file = vscode.Uri.joinPath(folder, 'index.html');
      await vscode.workspace.fs.createDirectory(folder);
      if (m.image) await saveMockup(folder, m.image);
      try { await vscode.workspace.fs.stat(file); } catch {
        await vscode.workspace.fs.writeFile(file, Buffer.from(site.skeleton(m.description.split(/[,\n]/)[0] || m.kind)));
      }
      const document = await vscode.workspace.openTextDocument(file);
      const current = site.currentSection(document.getText(), m.section);

      const config = vscode.workspace.getConfiguration('knightChat');
      let reply = '';
      for await (const delta of streamChat({
        baseUrl: config.get('baseUrl'),
        model: (m.image && config.get('visionModel')) || config.get('model'),
        apiKey: await this.context.secrets.get('knightChat.apiKey'),
        messages: site.sectionMessages({ ...m, current }),
        signal: abort.signal,
      })) reply += delta;

      // Relire le document : il a pu être modifié pendant la génération.
      const page = site.applySection(document.getText(), m.section, site.parseSection(reply, m.section));
      const edit = new vscode.WorkspaceEdit();
      edit.replace(file, new vscode.Range(0, 0, document.lineCount, 0), page);
      if (!await vscode.workspace.applyEdit(edit)) throw new Error('Impossible de modifier index.html.');
      await document.save();
      await vscode.window.showTextDocument(document, { viewColumn: vscode.ViewColumn.One, preview: false });
      this.showPreview(folder, page);
      this.status(`Terminé : ${label}. Vérifiez l'aperçu, précisez et relancez pour corriger, ou passez à la partie suivante.`, true);
    } catch (err) {
      this.status(abort.signal.aborted ? 'Arrêté.' : err.cause?.message || err.message, true);
    } finally {
      this.abort = undefined;
    }
  }

  showPreview(folder, page) {
    if (!this.preview) {
      this.preview = vscode.window.createWebviewPanel('knightChat.preview', 'Aperçu du site',
        { viewColumn: vscode.ViewColumn.Two, preserveFocus: true }, { localResourceRoots: [folder] });
      this.preview.onDidDispose(() => { this.preview = undefined; });
    }
    const { webview } = this.preview;
    const head = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; ' +
      `img-src data: https: ${webview.cspSource};"><base href="${webview.asWebviewUri(folder)}/">`;
    webview.html = page.replace('<head>', () => `<head>${head}`);
  }
}

async function saveMockup(folder, dataUrl) {
  const data = dataUrl.match(/^data:image\/jpeg;base64,(.+)$/)?.[1];
  if (data) await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(folder, 'maquette.jpg'), Buffer.from(data, 'base64'));
}

module.exports = { SiteBuilder };
