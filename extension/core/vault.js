(function (root) {
  "use strict";

  const PBKDF2_ITERATIONS = 120000;
  const SALT_BYTES = 16;
  const IV_BYTES = 12;

  function getCrypto() {
    if (root.crypto && root.crypto.subtle) {
      return root.crypto;
    }
    throw new Error("Web Crypto API is not available in this environment.");
  }

  function bytesToBase64(bytes) {
    if (typeof Buffer !== "undefined") {
      return Buffer.from(bytes).toString("base64");
    }
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function base64ToBytes(b64) {
    if (typeof Buffer !== "undefined") {
      return new Uint8Array(Buffer.from(b64, "base64"));
    }
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }

  async function deriveAesKey(passphrase, saltBytes, iterations) {
    const cryptoApi = getCrypto();
    const encoder = new TextEncoder();
    const baseKey = await cryptoApi.subtle.importKey(
      "raw",
      encoder.encode(passphrase),
      { name: "PBKDF2" },
      false,
      ["deriveKey"]
    );
    return cryptoApi.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: saltBytes,
        iterations: iterations || PBKDF2_ITERATIONS,
        hash: "SHA-256"
      },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  async function encryptVault(payload, passphrase) {
    if (typeof passphrase !== "string" || passphrase.length < 4) {
      throw new Error("Mật khẩu khóa Vault phải có ít nhất 4 ký tự.");
    }
    const cryptoApi = getCrypto();
    const salt = cryptoApi.getRandomValues(new Uint8Array(SALT_BYTES));
    const iv = cryptoApi.getRandomValues(new Uint8Array(IV_BYTES));
    const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS);
    const plaintext = new TextEncoder().encode(JSON.stringify(payload));
    const cipherBuf = await cryptoApi.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      plaintext
    );
    return {
      v: 1,
      alg: "AES-256-GCM",
      kdf: "PBKDF2-SHA256",
      iter: PBKDF2_ITERATIONS,
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ct: bytesToBase64(new Uint8Array(cipherBuf))
    };
  }

  async function decryptVault(bundle, passphrase) {
    if (!bundle || bundle.v !== 1 || !bundle.salt || !bundle.iv || !bundle.ct) {
      throw new Error("Định dạng gói mã hóa không hợp lệ.");
    }
    if (typeof passphrase !== "string" || !passphrase.length) {
      throw new Error("Vui lòng nhập mật khẩu mở khóa.");
    }
    const cryptoApi = getCrypto();
    const salt = base64ToBytes(bundle.salt);
    const iv = base64ToBytes(bundle.iv);
    const ct = base64ToBytes(bundle.ct);
    const key = await deriveAesKey(passphrase, salt, bundle.iter || PBKDF2_ITERATIONS);
    try {
      const plainBuf = await cryptoApi.subtle.decrypt(
        { name: "AES-GCM", iv },
        key,
        ct
      );
      return JSON.parse(new TextDecoder().decode(plainBuf));
    } catch (_err) {
      throw new Error("Sai mật khẩu hoặc dữ liệu đã bị thay đổi.");
    }
  }

  function fnv1a16(input) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return ((hash >>> 0) & 0xffff).toString(16).toUpperCase().padStart(4, "0");
  }

  function generateLicenseKey(blockA, blockB) {
    const a = String(blockA || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4).padEnd(4, "X");
    const b = String(blockB || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4).padEnd(4, "9");
    const sig = fnv1a16(`FSNAP::${a}::${b}::V1`);
    return `FSNAP-PRO-${a}-${b}-${sig}`;
  }

  function validateLicenseKey(rawKey) {
    if (typeof rawKey !== "string") return false;
    const cleaned = rawKey.trim().toUpperCase();
    const match = /^FSNAP-PRO-([A-Z0-9]{4})-([A-Z0-9]{4})-([A-F0-9]{4})$/.exec(cleaned);
    if (!match) return false;
    const expected = fnv1a16(`FSNAP::${match[1]}::${match[2]}::V1`);
    return match[3] === expected;
  }

  const api = {
    PBKDF2_ITERATIONS,
    encryptVault,
    decryptVault,
    generateLicenseKey,
    validateLicenseKey
  };

  root.FormSnapVault = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
