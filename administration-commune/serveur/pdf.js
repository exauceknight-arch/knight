// Génération du document au format PDF (une page A4), sans dépendance externe.
"use strict";
const qrcode = require("./vendor/qrcode"); // licence MIT, K. Arase

// Caractères de WinAnsiEncoding situés hors de Latin-1.
const WIN = { "€": 0x80, "…": 0x85, "Œ": 0x8c, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "–": 0x96, "—": 0x97, "œ": 0x9c };

function texte(s) {
  let out = "";
  for (const ch of String(s).normalize("NFC")) {
    let c = WIN[ch] ?? ch.codePointAt(0);
    if (c > 255 || c < 32) c = c === 0x202f ? 32 : 63; // « ? » pour les caractères non représentables
    const car = String.fromCharCode(c);
    out += "()\\".includes(car) ? "\\" + car : car;
  }
  return out;
}

// Découpe approximative : largeur moyenne d'un caractère Helvetica ≈ 0,5 × taille.
function lignes(s, taille, largeur) {
  const max = Math.floor(largeur / (taille * 0.5));
  const out = [""];
  for (const mot of String(s).split(/\s+/).flatMap((m) => m.match(new RegExp(`.{1,${max}}`, "gu")) || [])) {
    const cur = out[out.length - 1];
    if (cur && cur.length + mot.length + 1 > max) out.push(mot);
    else out[out.length - 1] = cur ? `${cur} ${mot}` : mot;
  }
  return out;
}

function assembler(contenu) {
  const flux = Buffer.from(contenu, "latin1");
  const police = (nom) => `<< /Type /Font /Subtype /Type1 /BaseFont /${nom} /Encoding /WinAnsiEncoding >>`;
  const objets = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
    police("Helvetica"),
    police("Helvetica-Bold"),
    `<< /Length ${flux.length} >>\nstream\n${contenu}\nendstream`
  ];
  let pdf = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const positions = objets.map((o, i) => {
    const pos = pdf.length;
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return pos;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n`;
  pdf += positions.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objets.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

/**
 * acte : { titre, commune, service, responsable, signataire, delivre_at, ref, code, lignes: [[libellé, valeur]] }
 * specimen : filigrane obligatoire tant que la solution n'est pas officiellement en service.
 */
function document(acte, { specimen = true, lien = null } = {}) {
  const c = [];
  const ecrire = (x, y, s, taille = 11, gras = false) => c.push(`BT /${gras ? "F2" : "F1"} ${taille} Tf ${x} ${y} Td (${texte(s)}) Tj ET`);
  c.push("q 0.957 0.937 0.914 rg 0 0 595 842 re f Q");
  if (specimen) c.push(`q 0.82 g BT /F2 42 Tf 0.707 0.707 -0.707 0.707 110 180 Tm (${texte("SPÉCIMEN – SANS VALEUR")}) Tj ET Q`);

  // En-tête : barre bleu, jaune, rouge et nom de la ville, puis commune et service.
  [["0 0.5 1", 796], ["0.97 0.84 0.09", 778], ["0.81 0.06 0.13", 760]].forEach(([couleur, y]) => c.push(`q ${couleur} rg 56 ${y} 3 18 re f Q`));
  ecrire(68, 808, "RÉPUBLIQUE DÉMOCRATIQUE DU CONGO", 10, true);
  ecrire(68, 794, "VILLE", 15, true);
  ecrire(68, 776, "DE KINSHASA", 15, true);
  // QR code : lien vers la page qui affiche le document enregistré dans la base.
  if (lien) {
    const qr = qrcode(0, "M");
    qr.addData(lien);
    qr.make();
    const n = qr.getModuleCount(), m = 84 / n;
    c.push("q 1 g 447 739 100 100 re f Q");
    c.push("q 0 g");
    for (let l = 0; l < n; l++) for (let k = 0; k < n; k++) {
      if (qr.isDark(l, k)) c.push(`${(455 + k * m).toFixed(2)} ${(831 - (l + 1) * m).toFixed(2)} ${m.toFixed(2)} ${m.toFixed(2)} re f`);
    }
    c.push("Q");
  }
  ecrire(56, 738, acte.commune, 11, true);
  ecrire(56, 724, acte.service, 11, true);
  const taille = acte.titre.length > 40 ? 13 : 16;
  const titre = acte.titre.toUpperCase();
  const largeur = Math.min(483, titre.length * taille * 0.64);
  const x = (595 - largeur) / 2;
  ecrire(x.toFixed(0), 694, titre, taille, true);
  c.push(`0.8 w ${x.toFixed(0)} 690 m ${(x + largeur).toFixed(0)} 690 l S`);
  ecrire(56, 672, `Référence : ${acte.ref}`, 10);

  let y = 650;
  // Document rédigé en phrases (modèle de la commune) ou liste des informations.
  for (const paragraphe of acte.texte ? acte.texte.split("\n") : []) {
    for (const l of lignes(paragraphe, 11, 483)) { ecrire(56, y, l, 11); y -= 18; }
    y -= 8;
  }
  for (const [libelle, valeur] of acte.texte ? [] : acte.lignes) {
    ecrire(56, y, libelle, 9);
    for (const l of lignes(valeur || "—", 12, 483)) { y -= 16; ecrire(56, y, l, 12, true); }
    y -= 22;
  }

  const date = new Date(acte.delivre_at).toLocaleDateString("fr-FR");
  ecrire(320, 172, `Fait à ${acte.commune.replace(/^Commune de /, "")}, le ${date}`, 11);
  ecrire(320, 156, acte.responsable, 11, true);
  ecrire(320, 138, "Signature et sceau de la commune :", 9);
  c.push("q [3 3] 0 d 320 106 219 26 re S Q");
  ecrire(56, 118, `Dossier validé par : ${acte.signataire}`, 9);
  c.push("0.5 w 56 100 m 539 100 l S");
  ecrire(56, 82, `Code de vérification : ${acte.code}`, 11, true);
  ecrire(56, 66, "Scannez le QR code, ou saisissez ce code sur le site de la commune, rubrique « Vérifier un document ».", 9);
  return assembler(c.join("\n"));
}

module.exports = { document, lignes };
