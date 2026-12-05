import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const survey = require("../extension/core/survey-pipeline.js");

const DEMO_PAYLOAD = {
  title: "Khảo sát Chất lượng Dịch vụ & Sự hài lòng (Demo)",
  schema: {
    constructs: {
      CL: ["CL1", "CL2", "CL3"],
      HL: ["HL1", "HL2", "HL3"]
    },
    labels: {
      CL1: "Giao diện trực quan và dễ sử dụng",
      CL2: "Tốc độ xử lý nhanh và ổn định",
      CL3: "Tính năng đáp ứng đúng nhu cầu thực tế",
      HL1: "Tôi hài lòng với trải nghiệm tổng thể",
      HL2: "Sản phẩm xứng đáng với chi phí bỏ ra",
      HL3: "Tôi sẵn sàng giới thiệu cho đồng nghiệp"
    }
  },
  records: [
    { CL1: "Đồng ý", CL2: "Rất đồng ý", CL3: "Đồng ý", HL1: 4, HL2: 5, HL3: 4 },
    { CL1: "Rất đồng ý", CL2: "Rất đồng ý", CL3: "Rất đồng ý", HL1: 5, HL2: 5, HL3: 5 },
    { CL1: "Trung lập", CL2: "Đồng ý", CL3: "Trung lập", HL1: 3, HL2: 3, HL3: 4 },
    { CL1: "Đồng ý", CL2: "Đồng ý", CL3: "Đồng ý", HL1: 4, HL2: 4, HL3: 4 },
    { CL1: "Không đồng ý", CL2: "Trung lập", CL3: "Không đồng ý", HL1: 2, HL2: 2, HL3: 3 },
    { CL1: "Rất đồng ý", CL2: "Đồng ý", CL3: "Rất đồng ý", HL1: 5, HL2: 4, HL3: 5 }
  ]
};

function parseArgs(argv) {
  const args = { input: null, outDir: "dist/survey-export", demo: false };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--demo") args.demo = true;
    else if (argv[i] === "--input" && argv[i + 1]) args.input = argv[++i];
    else if (argv[i] === "--out" && argv[i + 1]) args.outDir = argv[++i];
  }
  return args;
}

const args = parseArgs(process.argv);
const payload = args.input
  ? JSON.parse(fs.readFileSync(args.input, "utf8"))
  : DEMO_PAYLOAD;

const outDir = path.resolve(args.outDir);
fs.mkdirSync(outDir, { recursive: true });

const spssCsv = survey.exportSPSSCsv(payload.records, payload.schema);
const spssSyntax = survey.generateSPSSSyntax(payload.schema, "spss_data.csv");
const smartPlsCsv = survey.exportSmartPLSCsv(payload.records, payload.schema);
const summary = survey.buildSummaryReport(payload.records, payload.schema);
const reportMd = survey.formatReportMarkdown(summary, payload.title);
const reportHtml = survey.formatReportHtmlAPA(summary, payload.title);

fs.writeFileSync(path.join(outDir, "spss_data.csv"), spssCsv, "utf8");
fs.writeFileSync(path.join(outDir, "spss_analysis.sps"), spssSyntax, "utf8");
fs.writeFileSync(path.join(outDir, "smartpls_data.csv"), smartPlsCsv, "utf8");
fs.writeFileSync(path.join(outDir, "report_apa.md"), reportMd, "utf8");
fs.writeFileSync(path.join(outDir, "report_apa.html"), reportHtml, "utf8");

console.log(`Exported SPSS + SmartPLS + APA Formatting pack to: ${outDir}`);
console.log(`Sample size N=${summary.sampleSize}, Constructs=${summary.reliability.length}`);
