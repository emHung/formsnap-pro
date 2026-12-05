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
    if (!trimmed) return null;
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

  function parseCsvText(csvText) {
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;
    const text = String(csvText || "").replace(/^\uFEFF/, "");

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field.trim());
        field = "";
      } else if (ch === "\n") {
        row.push(field.trim());
        if (row.some((c) => c !== "")) rows.push(row);
        row = [];
        field = "";
      } else if (ch !== "\r") {
        field += ch;
      }
    }
    if (field.length || row.length) {
      row.push(field.trim());
      if (row.some((c) => c !== "")) rows.push(row);
    }
    if (rows.length < 2) return [];
    const headers = rows[0];
    return rows.slice(1).map((r) => {
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = r[idx] !== undefined ? r[idx] : "";
      });
      return obj;
    });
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

  function computePearson(xs, ys) {
    const pairs = [];
    for (let i = 0; i < Math.min(xs.length, ys.length); i++) {
      if (typeof xs[i] === "number" && Number.isFinite(xs[i]) && typeof ys[i] === "number" && Number.isFinite(ys[i])) {
        pairs.push([xs[i], ys[i]]);
      }
    }
    const n = pairs.length;
    if (n < 2) return null;
    const meanX = pairs.reduce((s, p) => s + p[0], 0) / n;
    const meanY = pairs.reduce((s, p) => s + p[1], 0) / n;
    let num = 0;
    let denX = 0;
    let denY = 0;
    for (let i = 0; i < n; i++) {
      const dx = pairs[i][0] - meanX;
      const dy = pairs[i][1] - meanY;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }
    if (denX === 0 || denY === 0) return 0;
    return num / Math.sqrt(denX * denY);
  }

  function computeCronbachAlpha(matrixRows) {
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

  function computeReliabilityDetails(matrixRows, itemNames) {
    const validRows = matrixRows.filter(
      (row) => Array.isArray(row) && row.length >= 2 && row.every((v) => typeof v === "number" && Number.isFinite(v))
    );
    const overallAlpha = computeCronbachAlpha(validRows);
    const k = itemNames.length;

    const items = itemNames.map((name, idx) => {
      const itemCol = validRows.map((r) => r[idx]);
      const restTotals = validRows.map((r) => {
        let sum = 0;
        for (let j = 0; j < k; j++) {
          if (j !== idx) sum += r[j];
        }
        return sum;
      });
      const itemTotalCorr = computePearson(itemCol, restTotals);
      let alphaIfDeleted = null;
      if (k >= 3) {
        const reducedMatrix = validRows.map((r) => r.filter((_, j) => j !== idx));
        alphaIfDeleted = computeCronbachAlpha(reducedMatrix);
      }
      return {
        variable: sanitizeVarName(name),
        correctedItemTotalCorr: itemTotalCorr,
        alphaIfDeleted,
        keep: itemTotalCorr === null ? false : itemTotalCorr >= 0.3
      };
    });

    return { overallAlpha, items };
  }

  function screenAndNormalizeDataset(records, schema) {
    const constructs = (schema && schema.constructs) || {};
    const demographics = (schema && schema.demographics) || [];
    const reverseSet = new Set(((schema && schema.reverseItems) || []).map((v) => String(v)));
    const scaleMin = (schema && schema.scaleMin) || 1;
    const scaleMax = (schema && schema.scaleMax) || 5;
    const maxMissingRatio = schema && typeof schema.maxMissingRatio === "number" ? schema.maxMissingRatio : 0.1;
    const dropStraightLiners = schema && schema.dropStraightLiners !== false;

    const orderedVars = [];
    Object.values(constructs).forEach((items) => {
      items.forEach((item) => {
        if (!orderedVars.includes(item)) orderedVars.push(item);
      });
    });

    if (!orderedVars.length && Array.isArray(records) && records.length) {
      Object.keys(records[0]).forEach((k) => {
        if (!demographics.includes(k)) orderedVars.push(k);
      });
    }

    let removedMissing = 0;
    let removedStraightLine = 0;
    const validRows = [];
    const validDemoRows = [];

    (records || []).forEach((rec) => {
      const encoded = {};
      let missingCount = 0;
      const rawNumericVals = [];

      orderedVars.forEach((v) => {
        const rawVal = encodeLikertValue(rec[v], schema && schema.likertMap);
        if (rawVal === null) {
          encoded[v] = null;
          missingCount++;
          return;
        }
        rawNumericVals.push(rawVal);
        encoded[v] = reverseSet.has(v) ? (scaleMin + scaleMax - rawVal) : rawVal;
      });

      const missingRatio = orderedVars.length ? missingCount / orderedVars.length : 0;
      if (missingRatio > maxMissingRatio) {
        removedMissing++;
        return;
      }

      if (dropStraightLiners && rawNumericVals.length >= 4) {
        const { sd } = computeMeanAndSD(rawNumericVals);
        if (sd === 0) {
          removedStraightLine++;
          return;
        }
      }

      validRows.push(encoded);
      const demoRow = {};
      demographics.forEach((d) => {
        demoRow[d] = String(rec[d] ?? "").trim() || "Khong ro";
      });
      validDemoRows.push(demoRow);
    });

    return {
      orderedVars,
      demographics,
      encodedRows: validRows,
      demoRows: validDemoRows,
      constructs,
      labels: (schema && schema.labels) || {},
      screening: {
        rawCount: (records || []).length,
        validCount: validRows.length,
        removedMissing,
        removedStraightLine
      }
    };
  }

  function exportSmartPLSCsv(records, schema) {
    const { orderedVars, encodedRows } = screenAndNormalizeDataset(records, schema);
    const headers = orderedVars.map(sanitizeVarName);
    const lines = [headers.join(",")];
    encodedRows.forEach((row) => {
      const vals = orderedVars.map((v) => (row[v] === null ? "-99" : String(row[v])));
      lines.push(vals.join(","));
    });
    return lines.join("\n");
  }

  function exportSPSSCsv(records, schema) {
    const { orderedVars, demographics, encodedRows, demoRows } = screenAndNormalizeDataset(records, schema);
    const allCols = [...demographics, ...orderedVars];
    const headers = allCols.map((v) => csvEscape(sanitizeVarName(v)));
    const lines = [headers.join(",")];
    encodedRows.forEach((row, idx) => {
      const vals = allCols.map((v) => {
        if (demographics.includes(v)) return csvEscape(demoRows[idx][v]);
        return row[v] === null ? "" : csvEscape(row[v]);
      });
      lines.push(vals.join(","));
    });
    return "\uFEFF" + lines.join("\r\n");
  }

  function generateSPSSSyntax(schema, csvFilename) {
    const file = csvFilename || "spss_data.csv";
    const constructs = (schema && schema.constructs) || {};
    const demographics = (schema && schema.demographics) || [];
    const labels = (schema && schema.labels) || {};
    const constructNames = Object.keys(constructs);
    const allVars = [];
    Object.values(constructs).forEach((items) => {
      items.forEach((i) => {
        const s = sanitizeVarName(i);
        if (!allVars.includes(s)) allVars.push(s);
      });
    });

    const lines = [
      "* ==========================================================.",
      "* FormSnap Pro v1.1 — Auto-Generated IBM SPSS Syntax (.sps).",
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
      lines.push(".", "");
    }

    if (demographics.length) {
      const demoVars = demographics.map(sanitizeVarName).join(" ");
      lines.push("* 1. Thong ke tan so nhan khau hoc.");
      lines.push(`FREQUENCIES VARIABLES=${demoVars} /ORDER=ANALYSIS.`, "");
    }

    if (allVars.length) {
      lines.push(`VALUE LABELS ${allVars.join(" ")}`);
      lines.push("  1 'Rat khong dong y' 2 'Khong dong y' 3 'Trung lap' 4 'Dong y' 5 'Rat dong y'.", "");
      lines.push("* 2. Thong ke mo ta.");
      lines.push(`DESCRIPTIVES VARIABLES=${allVars.join(" ")} /STATISTICS=MEAN STDDEV MIN MAX.`, "");
    }

    lines.push("* 3. Kiem dinh do tin cay thang do (Cronbach's Alpha).");
    constructNames.forEach((cName) => {
      const cleanItems = constructs[cName].map(sanitizeVarName);
      if (cleanItems.length >= 2) {
        lines.push("RELIABILITY");
        lines.push(`  /VARIABLES=${cleanItems.join(" ")}`);
        lines.push(`  /SCALE('${cName}') ALL`);
        lines.push("  /MODEL=ALPHA /STATISTICS=DESCRIPTIVE SCALE /SUMMARY=TOTAL.", "");
      }
    });

    if (allVars.length >= 3) {
      lines.push("* 4. Phan tich nhan to kham pha (EFA).");
      lines.push("FACTOR");
      lines.push(`  /VARIABLES ${allVars.join(" ")}`);
      lines.push(`  /ANALYSIS ${allVars.join(" ")}`);
      lines.push("  /PRINT INITIAL KMO EXTRACTION ROTATION");
      lines.push("  /CRITERIA MINEIGEN(1) ITERATE(25) /EXTRACTION PAF /ROTATION PROMAX(4).", "");
    }

    if (constructNames.length >= 2) {
      lines.push("* 5. Tinh bien dai dien (Mean) & Tuong quan Pearson.");
      const meanVars = [];
      constructNames.forEach((cName) => {
        const cleanName = `F_${sanitizeVarName(cName)}`;
        const cleanItems = constructs[cName].map(sanitizeVarName);
        if (cleanItems.length) {
          lines.push(`COMPUTE ${cleanName} = MEAN(${cleanItems.join(", ")}).`);
          meanVars.push(cleanName);
        }
      });
      lines.push("EXECUTE.", "");
      lines.push(`CORRELATIONS /VARIABLES=${meanVars.join(" ")} /PRINT=TWOTAIL NOSIG.`, "");

      const dependent = meanVars[meanVars.length - 1];
      const independents = meanVars.slice(0, -1);
      if (independents.length >= 1) {
        lines.push("* 6. Hoi quy tuyen tinh da bien (kem kiem tra da cong tuyen VIF).");
        lines.push("REGRESSION");
        lines.push("  /STATISTICS COEFF OUTS R ANOVA COLLIN TOL");
        lines.push(`  /DEPENDENT ${dependent}`);
        lines.push(`  /METHOD=ENTER ${independents.join(" ")}.`, "");
      }
    }

    return lines.join("\n");
  }

  function buildSummaryReport(records, schema) {
    const data = screenAndNormalizeDataset(records, schema);
    const { orderedVars, demographics, encodedRows, demoRows, constructs, labels, screening } = data;

    const demographicTables = demographics.map((dKey) => {
      const counts = {};
      demoRows.forEach((r) => {
        const val = r[dKey];
        counts[val] = (counts[val] || 0) + 1;
      });
      const total = demoRows.length || 1;
      return {
        variable: sanitizeVarName(dKey),
        label: labels[dKey] || dKey,
        groups: Object.entries(counts).map(([group, n]) => ({
          group,
          n,
          percent: (n / total) * 100
        }))
      };
    });

    const itemStats = orderedVars.map((v) => {
      const col = encodedRows.map((r) => r[v]);
      return {
        variable: sanitizeVarName(v),
        label: labels[v] || v,
        ...computeMeanAndSD(col)
      };
    });

    const reliability = Object.entries(constructs).map(([name, items]) => {
      const matrix = encodedRows.map((row) => items.map((i) => row[i]));
      const details = computeReliabilityDetails(matrix, items);
      const alpha = details.overallAlpha;
      return {
        construct: name,
        itemCount: items.length,
        cronbachAlpha: alpha,
        verdict: alpha === null ? "Khong du du lieu" : alpha >= 0.7 ? "Dat chuan (>= 0.70)" : alpha >= 0.6 ? "Chap nhan duoc (>= 0.60)" : "Can xem xet (< 0.60)",
        items: details.items
      };
    });

    const constructNames = Object.keys(constructs);
    const constructVectors = {};
    constructNames.forEach((cName) => {
      const items = constructs[cName];
      constructVectors[cName] = encodedRows.map((row) => {
        const vals = items.map((i) => row[i]).filter((v) => typeof v === "number" && Number.isFinite(v));
        return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
      });
    });

    const correlationMatrix = constructNames.map((rowName) => ({
      construct: rowName,
      values: constructNames.map((colName) =>
        rowName === colName ? 1 : computePearson(constructVectors[rowName], constructVectors[colName])
      )
    }));

    return {
      sampleSize: encodedRows.length,
      screening,
      demographicTables,
      itemStats,
      reliability,
      constructNames,
      correlationMatrix
    };
  }

  function formatReportMarkdown(report, title) {
    const sc = report.screening || { rawCount: report.sampleSize, validCount: report.sampleSize, removedMissing: 0, removedStraightLine: 0 };
    const lines = [
      `# ${title || "Báo cáo Thống kê Mô tả, Cronbach's Alpha & Tương quan (APA Format)"}`,
      "",
      `- **Tổng phiếu thu về:** \`${sc.rawCount}\` | **Loại thiếu dữ liệu:** \`${sc.removedMissing}\` | **Loại phiếu rác (SD=0):** \`${sc.removedStraightLine}\` | **Cỡ mẫu hợp lệ (N):** \`${sc.validCount}\``,
      ""
    ];

    if (report.demographicTables && report.demographicTables.length) {
      lines.push("## Bảng 1. Đặc điểm nhân khẩu học của mẫu nghiên cứu", "");
      lines.push("| Tiêu chí | Nhóm | Tần số (n) | Tỷ lệ (%) |");
      lines.push("|---|---|---:|---:|");
      report.demographicTables.forEach((tbl) => {
        tbl.groups.forEach((g) => {
          lines.push(`| ${tbl.label} | ${g.group} | ${g.n} | ${g.percent.toFixed(1)}% |`);
        });
      });
      lines.push("");
    }

    lines.push("## Bảng 2. Thống kê mô tả các biến quan sát", "");
    lines.push("| Biến | Mô tả | N | Mean | SD | Min | Max |");
    lines.push("|---|---|---:|---:|---:|---:|---:|");
    report.itemStats.forEach((s) => {
      lines.push(`| ${s.variable} | ${s.label} | ${s.n} | ${s.mean.toFixed(2)} | ${s.sd.toFixed(2)} | ${s.min} | ${s.max} |`);
    });

    if (report.reliability.length) {
      lines.push("", "## Bảng 3. Kiểm định độ tin cậy thang đo (Cronbach's Alpha & Item-Total)", "");
      lines.push("| Nhân tố / Biến | Tương quan biến tổng | Alpha nếu loại biến | Cronbach's Alpha | Đánh giá |");
      lines.push("|---|---:|---:|---:|---|");
      report.reliability.forEach((r) => {
        const aStr = r.cronbachAlpha === null ? "N/A" : r.cronbachAlpha.toFixed(3);
        lines.push(`| **${r.construct}** (${r.itemCount} biến) | — | — | **${aStr}** | **${r.verdict}** |`);
        (r.items || []).forEach((it) => {
          const rIt = it.correctedItemTotalCorr === null ? "N/A" : it.correctedItemTotalCorr.toFixed(3);
          const aDel = it.alphaIfDeleted === null ? "N/A" : it.alphaIfDeleted.toFixed(3);
          lines.push(`| &nbsp;&nbsp;${it.variable} | ${rIt} | ${aDel} | | ${it.keep ? "Đạt (>= 0.30)" : "Xem xét loại (< 0.30)"} |`);
        });
      });
    }

    if (report.constructNames && report.constructNames.length >= 2) {
      lines.push("", "## Bảng 4. Ma trận tương quan Pearson giữa các nhân tố", "");
      lines.push(`| Nhân tố | ${report.constructNames.join(" | ")} |`);
      lines.push(`|---|${report.constructNames.map(() => "---:").join("|")}|`);
      report.correlationMatrix.forEach((row) => {
        const cells = row.values.map((v) => (v === null ? "N/A" : v.toFixed(3)));
        lines.push(`| **${row.construct}** | ${cells.join(" | ")} |`);
      });
    }

    return lines.join("\n");
  }

  function formatReportHtmlAPA(report, title) {
    const sc = report.screening || { rawCount: report.sampleSize, validCount: report.sampleSize, removedMissing: 0, removedStraightLine: 0 };

    const demoHtml = (report.demographicTables && report.demographicTables.length)
      ? `<h2>Bảng 1. Đặc điểm nhân khẩu học mẫu nghiên cứu</h2>
         <table><thead><tr><th>Tiêu chí</th><th>Nhóm</th><th class="num">Tần số (n)</th><th class="num">Tỷ lệ (%)</th></tr></thead>
         <tbody>${report.demographicTables.map((t) => t.groups.map((g) => `<tr><td>${t.label}</td><td>${g.group}</td><td class="num">${g.n}</td><td class="num">${g.percent.toFixed(1)}%</td></tr>`).join("")).join("")}</tbody></table>`
      : "";

    const rowsDesc = report.itemStats.map((s) => `
      <tr>
        <td>${s.variable}</td><td>${s.label}</td>
        <td class="num">${s.n}</td><td class="num">${s.mean.toFixed(2)}</td>
        <td class="num">${s.sd.toFixed(2)}</td><td class="num">${s.min}</td><td class="num">${s.max}</td>
      </tr>`).join("");

    const rowsAlpha = report.reliability.map((r) => {
      const head = `<tr class="group-row"><td><strong>${r.construct}</strong> (${r.itemCount} biến)</td><td class="num">—</td><td class="num">—</td><td class="num"><strong>${r.cronbachAlpha === null ? "N/A" : r.cronbachAlpha.toFixed(3)}</strong></td><td><strong>${r.verdict}</strong></td></tr>`;
      const children = (r.items || []).map((it) => `<tr><td style="padding-left:20px;">${it.variable}</td><td class="num">${it.correctedItemTotalCorr === null ? "N/A" : it.correctedItemTotalCorr.toFixed(3)}</td><td class="num">${it.alphaIfDeleted === null ? "N/A" : it.alphaIfDeleted.toFixed(3)}</td><td></td><td>${it.keep ? "Đạt" : "Loại (< 0.30)"}</td></tr>`).join("");
      return head + children;
    }).join("");

    const corrHtml = (report.constructNames && report.constructNames.length >= 2)
      ? `<h2>Bảng 4. Ma trận tương quan Pearson giữa các nhân tố</h2>
         <table><thead><tr><th>Nhân tố</th>${report.constructNames.map((c) => `<th class="num">${c}</th>`).join("")}</tr></thead>
         <tbody>${report.correlationMatrix.map((row) => `<tr><td><strong>${row.construct}</strong></td>${row.values.map((v) => `<td class="num">${v === null ? "N/A" : v.toFixed(3)}</td>`).join("")}</tr>`).join("")}</tbody></table>`
      : "";

    const passedConstructs = report.reliability.filter((r) => r.cronbachAlpha !== null && r.cronbachAlpha >= 0.7).length;

    return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="vi">
<head>
<meta charset="UTF-8" />
<title>${title || "Báo cáo APA — FormSnap Pro"}</title>
<style>
  body { font-family: "Times New Roman", Times, serif; font-size: 13pt; color: #111; max-width: 820px; margin: 32px auto; line-height: 1.5; }
  h1 { font-size: 16pt; margin-bottom: 6px; }
  h2 { font-size: 13pt; margin-top: 22px; margin-bottom: 8px; font-style: italic; font-weight: normal; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 14px; border-top: 2px solid #111; border-bottom: 2px solid #111; }
  th { border-bottom: 1px solid #111; text-align: left; padding: 6px 8px; font-weight: bold; }
  td { padding: 5px 8px; }
  .group-row td { border-top: 1px solid #999; background: #f8f8f8; }
  .num { text-align: right; }
  .comment { font-size: 12pt; margin-bottom: 18px; text-align: justify; }
  .note { font-size: 11pt; font-style: italic; color: #333; margin-top: 20px; }
</style>
</head>
<body>
  <h1>${title || "Báo cáo Kết quả Xử lý Dữ liệu Khảo sát (APA Format)"}</h1>
  <p class="comment"><strong>Làm sạch dữ liệu (Data Screening):</strong> Từ tổng số <em>N</em> = ${sc.rawCount} phiếu khảo sát thu về, hệ thống đã rà soát và loại bỏ ${sc.removedMissing} phiếu thiếu dữ liệu và ${sc.removedStraightLine} phiếu trả lời cùng một đáp án (straight-lining, SD = 0). Số phiếu hợp lệ đưa vào phân tích chính thức là <strong><em>N</em> = ${sc.validCount}</strong>.</p>
  ${demoHtml}
  <h2>Bảng 2. Thống kê mô tả các biến quan sát</h2>
  <table>
    <thead><tr><th>Biến</th><th>Mô tả</th><th class="num">N</th><th class="num">Mean</th><th class="num">SD</th><th class="num">Min</th><th class="num">Max</th></tr></thead>
    <tbody>${rowsDesc}</tbody>
  </table>
  <h2>Bảng 3. Kiểm định độ tin cậy thang đo (Cronbach's Alpha &amp; Tương quan biến tổng)</h2>
  <table>
    <thead><tr><th>Nhân tố / Biến quan sát</th><th class="num">Corrected Item-Total</th><th class="num">Alpha if Deleted</th><th class="num">Cronbach's &alpha;</th><th>Đánh giá</th></tr></thead>
    <tbody>${rowsAlpha}</tbody>
  </table>
  <p class="comment"><strong>Nhận xét:</strong> Có ${passedConstructs}/${report.reliability.length} nhân tố đạt hệ số Cronbach's Alpha &ge; 0.70. Các biến quan sát có hệ số tương quan biến tổng &ge; 0.30 đủ điều kiện đưa vào phân tích nhân tố khám phá (EFA) trên IBM SPSS và đánh giá mô hình đo lường trên SmartPLS.</p>
  ${corrHtml}
  <p class="note">Nguồn: Xuất tự động bởi FormSnap Pro v1.1 (SPSS + SmartPLS + Formatting APA). File hỗ trợ mở trực tiếp bằng Microsoft Word.</p>
</body>
</html>`;
  }

  const api = {
    LIKERT_5_MAP,
    encodeLikertValue,
    sanitizeVarName,
    parseCsvText,
    computeMeanAndSD,
    computePearson,
    computeCronbachAlpha,
    computeReliabilityDetails,
    screenAndNormalizeDataset,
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
