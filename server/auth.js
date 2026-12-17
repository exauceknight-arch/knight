// Mots de passe (scrypt) et jetons de session.
"use strict";
const crypto = require("node:crypto");

const SESSION_MS = 12 * 60 * 60 * 1000; // 12 h

function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

function verifyPassword(pw, stored) {
  const [algo, salt, key] = String(stored).split("$");
  if (algo !== "scrypt" || !salt || !key) return false;
  const expected = Buffer.from(key, "base64");
  const actual = crypto.scryptSync(pw, Buffer.from(salt, "base64"), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

// Calculé une fois, pour que la vérification prenne le même temps quand l'e-mail n'existe pas.
const DUMMY_HASH = hashPassword(crypto.randomBytes(16).toString("hex"));

const newToken = () => crypto.randomBytes(32).toString("base64url");
const hashToken = (t) => crypto.createHash("sha256").update(t).digest("hex");

// Limite les tentatives de connexion : 10 échecs par 15 min et par IP + e-mail.
const attempts = new Map();
function tooManyAttempts(key) {
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || now - a.start > 15 * 60 * 1000) return false;
  return a.count >= 10;
}
function recordFailure(key) {
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || now - a.start > 15 * 60 * 1000) attempts.set(key, { start: now, count: 1 });
  else a.count++;
}
const clearFailures = (key) => attempts.delete(key);

module.exports = {
  SESSION_MS, hashPassword, verifyPassword, DUMMY_HASH,
  newToken, hashToken, tooManyAttempts, recordFailure, clearFailures
};
