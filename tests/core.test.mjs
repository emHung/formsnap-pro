import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const vault = require("../extension/core/vault.js");
const matcher = require("../extension/core/matcher.js");
const survey = require("../extension/core/survey-pipeline.js");

test("vault encrypts and decrypts profile list with AES-256-GCM", async () => {
  const sample = [
    { id: "p1", name: "Cá nhân", fields: { fullName: "Em Hưng", email: "test@example.com" } }
  ];
  const bundle = await vault.encryptVault(sample, "StrongPass!2026");
  assert.equal(bundle.v, 1);
  assert.equal(bundle.alg, "AES-256-GCM");
  assert.ok(bundle.salt && bundle.iv && bundle.ct);

  const decrypted = await vault.decryptVault(bundle, "StrongPass!2026");
  assert.deepEqual(decrypted, sample);
});

test("vault rejects wrong passphrase", async () => {
  const bundle = await vault.encryptVault({ ok: true }, "RightPass123");
  await assert.rejects(
    () => vault.decryptVault(bundle, "WrongPass123"),
    /Sai mật khẩu/
  );
});

test("license key generator and validator agree", () => {
  const key = vault.generateLicenseKey("EMHG", "2026");
  assert.match(key, /^FSNAP-PRO-EMHG-2026-[A-F0-9]{4}$/);
  assert.equal(vault.validateLicenseKey(key), true);
  assert.equal(vault.validateLicenseKey("FSNAP-PRO-EMHG-2026-0000"), false);
  assert.equal(vault.validateLicenseKey("INVALID-KEY"), false);
});

test("matcher resolves English and Vietnamese form fields accurately", () => {
  const fields = {
    fullName: "Nguyen Van A",
    email: "a@example.com",
    phone: "0901234567",
    company: "ACME VN",
    taxId: "0312345678",
    address: "123 Le Loi"
  };

  assert.equal(
    matcher.matchFieldKey({ labelText: "Họ và tên", name: "ho_ten", type: "text" }, fields),
    "fullName"
  );
  assert.equal(
    matcher.matchFieldKey({ placeholder: "Nhập số điện thoại / Zalo", type: "tel" }, fields),
    "phone"
  );
  assert.equal(
    matcher.matchFieldKey({ name: "organization", labelText: "Tên công ty" }, fields),
    "company"
  );
  assert.equal(
    matcher.matchFieldKey({ name: "mst", labelText: "Mã số thuế" }, fields),
    "taxId"
  );
  assert.equal(
    matcher.matchFieldKey({ autocomplete: "street-address", name: "addr" }, fields),
    "address"
  );
});

test("survey pipeline encodes Likert VI/EN, computes Cronbach Alpha, and exports SPSS + SmartPLS + APA", () => {
  assert.equal(survey.encodeLikertValue("Rất đồng ý"), 5);
  assert.equal(survey.encodeLikertValue("Không đồng ý"), 2);
  assert.equal(survey.encodeLikertValue("Strongly Agree"), 5);

  const schema = {
    constructs: { CL: ["CL1", "CL2", "CL3"] },
    labels: { CL1: "De su dung", CL2: "Toc do nhanh", CL3: "On dinh" }
  };
  const records = [
    { CL1: "Rất đồng ý", CL2: 5, CL3: "Đồng ý" },
    { CL1: "Đồng ý", CL2: 4, CL3: "Đồng ý" },
    { CL1: "Trung lập", CL2: 3, CL3: "Trung lập" },
    { CL1: "Không đồng ý", CL2: 2, CL3: "Không đồng ý" }
  ];

  const spssCsv = survey.exportSPSSCsv(records, schema);
  assert.ok(spssCsv.startsWith("\uFEFFCL1,CL2,CL3"));

  const sps = survey.generateSPSSSyntax(schema, "spss_data.csv");
  assert.ok(sps.includes("RELIABILITY"));
  assert.ok(sps.includes("FACTOR"));

  const plsCsv = survey.exportSmartPLSCsv(records, schema);
  assert.ok(plsCsv.startsWith("CL1,CL2,CL3\n5,5,4"));

  const summary = survey.buildSummaryReport(records, schema);
  assert.equal(summary.sampleSize, 4);
  assert.ok(summary.reliability[0].cronbachAlpha > 0.9);

  const md = survey.formatReportMarkdown(summary, "Test Report");
  assert.ok(md.includes("Cronbach's Alpha"));
  const html = survey.formatReportHtmlAPA(summary, "Test Report");
  assert.ok(html.includes("Times New Roman"));
});
