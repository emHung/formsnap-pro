import crypto from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const vault = require("../extension/core/vault.js");

const args = process.argv.slice(2);
let count = 5;
let prefix = "EMHG";

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--count" && args[i + 1]) count = Math.max(1, Math.min(100, Number(args[++i]) || 5));
  if (args[i] === "--prefix" && args[i + 1]) prefix = String(args[++i]).toUpperCase();
}

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function randomBlock4() {
  const bytes = crypto.randomBytes(4);
  let out = "";
  for (let i = 0; i < 4; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

for (let i = 0; i < count; i++) {
  const key = vault.generateLicenseKey(prefix, randomBlock4());
  if (!vault.validateLicenseKey(key)) {
    throw new Error(`Self-check failed for generated key: ${key}`);
  }
  console.log(key);
}
