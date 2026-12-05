(function (root) {
  "use strict";

  const LIKERT_5_MAP = {
    "1": 1, "rat khong dong y": 1, "hoan toan khong dong y": 1, "strongly disagree": 1,
    "2": 2, "khong dong y": 2, "disagree": 2,
    "3": 3, "trung lap": 3, "binh thuong": 3, "neutral": 3,
    "4": 4, "dong y": 4, "agree": 4,
    "5": 5, "rat dong y": 5, "hoan toan dong y": 5, "strongly agree": 5
  };

  function normalizeLabel(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[đĐ]/g, "d")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function encodeLikertValue(raw, customMap) {
    if (typeof raw === "number" && Number.isFinite(raw)) return raw;
    const trimmed = String(raw ?? "").trim();
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
    const norm = normalizeLabel(trimmed);
    if (customMap && Object.prototype.hasOwnProperty.call(customMap, norm)) {
      return Number(customMap[norm]);
    }
    if (Object.prototype.hasOwnProperty.call(LIKERT_5_MAP, norm)) {
      return LIKERT_5_MAP[norm];
    }
    return null;
  }

  function sanitizeVarName(name) {
    const cleaned = normalizeLabel(name).replace(/\s+/g, "_").replace(/^[^a-z]+/, "v_");
    return (cleaned || "var").slice(0, 32).toUpperCase();
  }

  function csvEscape(val) {
    const s = val === null || val === undefined ? "" : String(val);
    if (/[",\r\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function computeMeanAndSD(values) {
    const nums = values.filter((v) => typeof v === "number" && Number.isFinite(v));
    const n = nums.length;
    if (n === 0) return { n: 0, mean: 0, sd: 0, min: 0, max: 0 };
    const mean = nums.reduce((a, b) => a + b, 0) / n;
    const variance = n > 1
      ? nums.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1)
      : 0;
    return {
      n,
      mean,
      sd: Math.sqrt(variance),
      min: Math.min(...nums),
      max: Math.max(...nums)
    };
  }

  function computeCronbachAlpha(matrixRows) {
    // matrixRows: array of rows, each row is array of numeric item scores for one construct
    const validRows = matrixRows.filter(
      (row) => Array.isArray(row) && row.length >= 2 && row.every((v) => typeof v === "number" && Number.isFinite(v))
    );
    const n = validRows.length;
    if (n < 2) return null;
    const k = validRows[0].length;
    if (k < 2) return null;

    let sumItemVar = 0;
    for (let j = 0; j < k; j++) {
      const col = validRows.map((r) => r[j]);
      const { sd } = computeMeanAndSD(col);
      sumItemVar += sd * sd;
    }

    const totals = validRows.map((r) => r.reduce((a, b) => a + b, 0));
    const { sd: totalSd } = computeMeanAndSD(totals);
    const totalVar = totalSd * totalSd;
    if (totalVar === 0) return 0;

    return (k / (k - 1)) * (1 - sumItemVar / totalVar);
  }

  function normalizeDataset(records, schema) {
    // schema: { constructs: { CL: ["CL1", "CL2", "CL3"], HL: ["HL1", "HL2"] }, labels: { CL1: "..." }, likertMap?: {...} }
    const constructs = (schema && schema.constructs) || {};
    const orderedVars = [];
    Object.values(constructs).forEach((items) => {
      items.forEach((item) => {
        if (!orderedVars.includes(item)) orderedVars.push(item);
      });
    });

    if (!orderedVars.length && Array.isArray(records) && records.length) {
      Object.keys(records[0]).forEach((k) => orderedVars.push(k));
    }

    const encodedRows = (records || []).map((rec) => {
      const out = {};
      orderedVars.forEach((v) => {
        out[v] = encodeLikertValue(rec[v], schema && schema.likertMap);
      });
      return out;
    });

    return { orderedVars, encodedRows, constructs, labels: (schema && schema.labels) || {} };
  }

  function exportSmartPLSCsv(records, schema) {
    // SmartPLS requires strictly numeric values, clean alphanumeric variable names, no BOM required (standard UTF-8 CSV)
    const { orderedVars, encodedRows } = normalizeDataset(records, schema);
    const headers = orderedVars.map(sanitizeVarName);
    const lines = [headers.join(",")];
    encodedRows.forEach((row) => {
      const vals = orderedVars.map((v) => (row[v] === null ? "-99" : String(row[v])));
      lines.push(vals.join(","));
    });
    return lines.join("\n");
  }

  function exportSPSSCsv(records, schema) {
    // UTF-8 BOM CSV so SPSS & Excel on Windows display Vietnamese characters cleanly
    const { orderedVars, encodedRows } = normalizeDataset(records, schema);
    const headers = orderedVars.map((v) => csvEscape(sanitizeVarName(v)));
    const lines = [headers.join(",")];
    encodedRows.forEach((row) => {
      const vals = orderedVars.map((v) => (row[v] === null ? "" : csvEscape(row[v])));
      lines.push(vals.join(","));
    });
    return "\uFEFF" + lines.join("\r\n");
  }

  function generateSPSSSyntax(schema, csvFilename) {
    const file = csvFilename || "spss_data.csv";
    const constructs = (schema && schema.constructs) || {};
    const labels = (schema && schema.labels) || {};
    const allVars = [];
    Object.values(constructs).forEach((items) => {
      items.forEach((i) => {
        const s = sanitizeVarName(i);
        if (!allVars.includes(s)) allVars.push(s);
      });
    });

    const lines = [
      "* ==========================================================.",
      "* FormSnap Pro — Auto-Generated SPSS Syntax (.sps).",
      "* ==========================================================.",
      "",
      `GET DATA /TYPE=TXT /FILE='${file}'`,
      "  /DELCASE=LINE /DELIMITERS=',' /QUALIFIER='\"'",
      "  /ARRANGEMENT=DELIMITED /FIRSTCASE=2 /IMPORTCASE=ALL.",
      "EXECUTE.",
      ""
    ];

    if (Object.keys(labels).length) {
      lines.push("VARIABLE LABELS");
      Object.entries(labels).forEach(([k, lbl]) => {
        lines.push(`  ${sanitizeVarName(k)} '${String(lbl).replace(/'/g, "''")}'`);
      });
      lines.push(".");
      lines.push("");
    }

    if (allVars.length) {
      lines.push(`VALUE LABELS ${allVars.join(" ")}`);
      lines.push("  1 'Rat khong dong y'");
      lines.push("  2 'Khong dong y'");
      lines.push("  3 'Trung lap'");
      lines.push("  4 'Dong y'");
      lines.push("  5 'Rat dong y'.");
      lines.push("");
      lines.push(`DESCRIPTIVES VARIABLES=${allVars.join(" ")} /STATISTICS=MEAN STDDEV MIN MAX.`);
      lines.push("");
    }

    Object.entries(constructs).forEach(([constructName, items]) => {
      const cleanItems = items.map(sanitizeVarName);
      if (cleanItems.length >= 2) {
        lines.push(`* Cronbach's Alpha — ${constructName}.`);
        lines.push("RELIABILITY");
        lines.push(`  /VARIABLES=${cleanItems.join(" ")}`);
        lines.push(`  /SCALE('${constructName}') ALL`);
        lines.push("  /MODEL=ALPHA");
        lines.push("  /STATISTICS=DESCRIPTIVE SCALE");
        lines.push("  /SUMMARY=TOTAL.");
        lines.push("");
      }
    });

    if (allVars.length >= 3) {
      lines.push("* Exploratory Factor Analysis (EFA — Principal Axis / Promax).");
      lines.push("FACTOR");
      lines.push(`  /VARIABLES ${allVars.join(" ")}`);
      lines.push("  /ANALYSIS " + allVars.join(" "));
      lines.push("  /PRINT INITIAL KMO EXTRACTION ROTATION");
      lines.push("  /CRITERIA MINEIGEN(1) ITERATE(25)");
      lines.push("  /EXTRACTION PAF");
      lines.push("  /ROTATION PROMAX(4).");
      lines.push("");
    }

    return lines.join("\n");
  }

  function buildSummaryReport(records, schema) {
    const { orderedVars, encodedRows, constructs, labels } = normalizeDataset(records, schema);
    const itemStats = orderedVars.map((v) => {
      const col = encodedRows.map((r) => r[v]);
      const stats = computeMeanAndSD(col);
      return {
        variable: sanitizeVarName(v),
        label: labels[v] || v,
        ...stats
      };
    });

    const reliability = Object.entries(constructs).map(([name, items]) => {
      const matrix = encodedRows.map((row) => items.map((i) => row[i]));
      const alpha = computeCronbachAlpha(matrix);
      return {
        construct: name,
        itemCount: items.length,
        cronbachAlpha: alpha,
        verdict: alpha === null ? "Khong du du lieu" : alpha >= 0.7 ? "Dat chuan (>= 0.70)" : alpha >= 0.6 ? "Chap nhan duoc (>= 0.60)" : "Can xem xet (< 0.60)"
      };
    });

    return { sampleSize: encodedRows.length, itemStats, reliability };
  }

  function formatReportMarkdown(report, title) {
    const lines = [
      `# ${title || "Báo cáo Thống kê Mô tả & Độ tin cậy (APA Format)"}`,
      "",
      `- **Cỡ mẫu (N):** \`${report.sampleSize}\``,
      "",
      "## Bảng 1. Thống kê mô tả các biến quan sát",
      "",
      "| Biến | Mô tả | N | Mean | SD | Min | Max |",
      "|---|---|---:|---:|---:|---:|---:|"
    ];

    report.itemStats.forEach((s) => {
      lines.push(
        `| ${s.variable} | ${s.label} | ${s.n} | ${s.mean.toFixed(2)} | ${s.sd.toFixed(2)} | ${s.min} | ${s.max} |`
      );
    });

    if (report.reliability.length) {
      lines.push("", "## Bảng 2. Kiểm định độ tin cậy thang đo (Cronbach's Alpha)", "");
      lines.push("| Nhân tố | Số biến quan sát | Cronbach's Alpha | Đánh giá |");
      lines.push("|---|---:|---:|---|");
      report.reliability.forEach((r) => {
        const alphaStr = r.cronbachAlpha === null ? "N/A" : r.cronbachAlpha.toFixed(3);
        lines.push(`| ${r.construct} | ${r.itemCount} | ${alphaStr} | ${r.verdict} |`);
      });
    }

    return lines.join("\n");
  }

  function formatReportHtmlAPA(report, title) {
    const rows1 = report.itemStats.map((s) => `
      <tr>
        <td>${s.variable}</td>
        <td>${s.label}</td>
        <td class="num">${s.n}</td>
        <td class="num">${s.mean.toFixed(2)}</td>
        <td class="num">${s.sd.toFixed(2)}</td>
        <td class="num">${s.min}</td>
        <td class="num">${s.max}</td>
      </tr>`).join("");

    const rows2 = report.reliability.map((r) => `
      <tr>
        <td>${r.construct}</td>
        <td class="num">${r.itemCount}</td>
        <td class="num">${r.cronbachAlpha === null ? "N/A" : r.cronbachAlpha.toFixed(3)}</td>
        <td>${r.verdict}</td>
      </tr>`).join("");

    return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8" />
<title>${title || "Báo cáo APA — FormSnap Pro"}</title>
<style>
  body { font-family: "Times New Roman", Times, serif; font-size: 13pt; color: #111; max-width: 820px; margin: 32px auto; line-height: 1.5; }
  h1 { font-size: 16pt; margin-bottom: 6px; }
  h2 { font-size: 13pt; margin-top: 24px; margin-bottom: 8px; font-style: italic; font-weight: normal; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 20px; border-top: 2px solid #111; border-bottom: 2px solid #111; }
  th { border-bottom: 1px solid #111; text-align: left; padding: 6px 8px; font-weight: bold; }
  td { padding: 5px 8px; }
  .num { text-align: right; }
  .note { font-size: 11pt; font-style: italic; color: #333; }
</style>
</head>
<body>
  <h1>${title || "Báo cáo Thống kê Mô tả & Độ tin cậy Thang đo"}</h1>
  <p><strong>Cỡ mẫu hợp lệ:</strong> <em>N</em> = ${report.sampleSize}</p>
  <h2>Bảng 1. Thống kê mô tả các biến quan sát (APA Format)</h2>
  <table>
    <thead><tr><th>Biến</th><th>Mô tả</th><th class="num">N</th><th class="num">Mean</th><th class="num">SD</th><th class="num">Min</th><th class="num">Max</th></tr></thead>
    <tbody>${rows1}</tbody>
  </table>
  <h2>Bảng 2. Kết quả kiểm định Cronbach's Alpha</h2>
  <table>
    <thead><tr><th>Nhân tố</th><th class="num">Số biến</th><th class="num">Cronbach's &alpha;</th><th>Đánh giá</th></tr></thead>
    <tbody>${rows2}</tbody>
  </table>
  <p class="note">Ghi chú: Xuất tự động bởi FormSnap Pro (SPSS + SmartPLS + Formatting Pipeline). Có thể copy bảng trực tiếp vào Microsoft Word.</p>
</body>
</html>`;
  }

  const api = {
    LIKERT_5_MAP,
    encodeLikertValue,
    sanitizeVarName,
    computeMeanAndSD,
    computeCronbachAlpha,
    exportSmartPLSCsv,
    exportSPSSCsv,
    generateSPSSSyntax,
    buildSummaryReport,
    formatReportMarkdown,
    formatReportHtmlAPA
  };

  root.FormSnapSurvey = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
