"use strict";
// Si armoiries.jpg est absent (fichier non fourni), on retire l'image au lieu d'afficher une icône cassée.
document.querySelectorAll('img[src="armoiries.jpg"]').forEach((img) => img.addEventListener("error", () => img.remove()));
