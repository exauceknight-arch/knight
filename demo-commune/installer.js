"use strict";
// Enregistre le service worker (hors ligne simple) et propose "Installer l'application" si le navigateur le permet.
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
let evenementInstallation = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  evenementInstallation = e;
  const zone = document.getElementById("installer");
  if (zone) zone.hidden = false;
});
window.addEventListener("load", () => {
  const bouton = document.getElementById("boutonInstaller");
  if (bouton) bouton.onclick = async () => { if (evenementInstallation) { evenementInstallation.prompt(); evenementInstallation = null; } };
});
