import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const vault = require("../extension/core/vault.js");

const DEFAULT_DB = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..", "customers.json");

function loadDb(dbPath) {
  if (!fs.existsSync(dbPath)) return { customers: [] };
  return JSON.parse(fs.readFileSync(dbPath, "utf8"));
}

function saveDb(dbPath, db) {
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), "utf8");
}

function randomBlock4() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(4);
  let out = "";
  for (let i = 0; i < 4; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

function generateOrderId() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `ORD-${date}-${randomBlock4()}`;
}

function parseFlags(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--") && argv[i + 1] && !argv[i + 1].startsWith("--")) {
      flags[argv[i].slice(2)] = argv[++i];
    }
  }
  return flags;
}

const cmd = process.argv[2] || "stats";
const flags = parseFlags(process.argv.slice(3));
const dbPath = flags.db ? path.resolve(flags.db) : DEFAULT_DB;
const db = loadDb(dbPath);

if (cmd === "add") {
  const name = flags.name || "Khach hang";
  const contact = flags.contact || "";
  const plan = (flags.plan || "PRO_LIFETIME").toUpperCase();
  const amountVnd = Number(flags.vnd || (plan === "SPSS_SERVICE" ? 299000 : 149000));
  const amountUsd = Number(flags.usd || (plan === "SPSS_SERVICE" ? 19 : 9));
  const orderId = flags.order || generateOrderId();
  const licenseKey = plan === "PRO_LIFETIME" ? vault.generateLicenseKey("EMHG", randomBlock4()) : null;

  const entry = {
    orderId,
    name,
    contact,
    plan,
    amountVnd,
    amountUsd,
    status: "pending",
    licenseKey,
    createdAt: new Date().toISOString(),
    paidAt: null
  };

  db.customers.push(entry);
  saveDb(dbPath, db);
  console.log(JSON.stringify(entry, null, 2));
} else if (cmd === "mark-paid") {
  const target = db.customers.find((c) => c.orderId === flags.order);
  if (!target) {
    console.error(`Order not found: ${flags.order}`);
    process.exit(1);
  }
  target.status = "paid";
  target.paidAt = new Date().toISOString();
  saveDb(dbPath, db);

  console.log(`Marked PAID: ${target.orderId} (${target.name})`);
  console.log("--- TIN NHAN BAN GIAO CHO KHACH ---");
  console.log(`Chào ${target.name}, cảm ơn bạn đã thanh toán đơn ${target.orderId} (${target.plan}).`);
  if (target.licenseKey) {
    console.log(`Mã bản quyền FormSnap Pro của bạn: ${target.licenseKey}`);
  }
  console.log("Tải bản mới nhất: https://github.com/emHung/formsnap-pro/releases/latest");
  console.log("SPSS/SmartPLS Studio: https://emhung.github.io/formsnap-pro/survey-studio.html");
} else if (cmd === "list") {
  console.table(
    db.customers.map((c) => ({
      orderId: c.orderId,
      name: c.name,
      plan: c.plan,
      status: c.status,
      vnd: c.amountVnd,
      key: c.licenseKey || "-"
    }))
  );
} else if (cmd === "stats") {
  const paid = db.customers.filter((c) => c.status === "paid");
  const totalVnd = paid.reduce((s, c) => s + (c.amountVnd || 0), 0);
  const totalUsd = paid.reduce((s, c) => s + (c.amountUsd || 0), 0);
  console.log(JSON.stringify({
    totalCustomers: db.customers.length,
    paidOrders: paid.length,
    pendingOrders: db.customers.length - paid.length,
    revenueVnd: totalVnd,
    revenueUsd: totalUsd
  }, null, 2));
} else {
  console.log("Usage: node tools/customer-crm.mjs <add|mark-paid|list|stats> [--name ...] [--contact ...] [--plan PRO_LIFETIME|SPSS_SERVICE] [--order ORD-...]");
}
