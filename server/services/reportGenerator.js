import fs from "node:fs/promises";
import path from "node:path";
import { imageSize } from "image-size";
import {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell,
  WidthType, AlignmentType, BorderStyle, ShadingType, Header, Footer,
  PageNumber, HeadingLevel, PageBreak, TableLayoutType,
} from "docx";

const FONT = "Calibri";
const PAGE_CONTENT_WIDTH_PX = 600; // ~6.25in at 96 dpi, fits A4 with 1in margins
const SEVERITY = {
  critical: { label: "CRITICAL", color: "7F1D1D", bg: "FEE2E2" },
  high: { label: "HIGH", color: "B91C1C", bg: "FEE2E2" },
  medium: { label: "MEDIUM", color: "B45309", bg: "FEF3C7" },
  low: { label: "LOW", color: "1D4ED8", bg: "DBEAFE" },
  info: { label: "INFO", color: "475569", bg: "F1F5F9" },
};
const ORDER = ["critical", "high", "medium", "low", "info"];

const run = (text, opts = {}) => new TextRun({ text, font: FONT, ...opts });
const para = (children, opts = {}) =>
  new Paragraph({ spacing: { after: 100 }, ...opts, children: Array.isArray(children) ? children : [run(children)] });

const border = { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" };
const borders = { top: border, bottom: border, left: border, right: border };

const cell = (children, { width, bg, bold, color, align } = {}) =>
  new TableCell({
    borders,
    width: { size: width, type: WidthType.DXA },
    shading: bg ? { type: ShadingType.CLEAR, fill: bg, color: "auto" } : undefined,
    margins: { top: 70, bottom: 70, left: 110, right: 110 },
    children: [
      new Paragraph({
        alignment: align,
        children: [run(String(children), { bold, color, size: 20 })],
      }),
    ],
  });

const readImage = async (file) => {
  try {
    const data = await fs.readFile(file);
    const { width, height } = imageSize(data);
    const w = Math.min(PAGE_CONTENT_WIDTH_PX, width);
    return { data, width: w, height: Math.round((height * w) / width) };
  } catch {
    return null;
  }
};

const imageParagraph = (img, caption) => [
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 80, after: 40 },
    keepNext: true,
    children: [
      new ImageRun({
        type: "jpg",
        data: img.data,
        transformation: { width: img.width, height: img.height },
        altText: { title: caption, description: caption, name: caption },
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 160 },
    children: [run(caption, { italics: true, size: 18, color: "64748B" })],
  }),
];

const labelValue = (label, value) =>
  para([run(`${label}: `, { bold: true, size: 21 }), run(value, { size: 21 })]);

/**
 * Builds the Word report for a completed scan and writes it to
 * <scanDir>/<fileName>. Returns the file name.
 */
export const generateScanReport = async ({ scan, website, scanDir, fileName = "report.docx" }) => {
  const findings = [...(scan.findings || [])].sort((a, b) => {
    const pageDiff = String(a.pageUrl || "").localeCompare(String(b.pageUrl || ""));
    if (pageDiff !== 0) return pageDiff;
    const severityDiff = ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity);
    return severityDiff;
  });
  const counts = Object.fromEntries(ORDER.map((s) => [s, findings.filter((f) => f.severity === s).length]));
  const date = new Date(scan.completedAt || scan.createdAt || Date.now());
  const dateText = date.toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" });

  const body = [];

  /* ---- Cover ---- */
  body.push(
    new Paragraph({ spacing: { before: 1400, after: 120 }, children: [run("DViO QA", { bold: true, size: 28, color: "2563EB" })] }),
    new Paragraph({ spacing: { after: 160 }, children: [run("Website Quality Assurance Report", { bold: true, size: 56, color: "0F172A" })] }),
    new Paragraph({
      spacing: { after: 360 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: "2563EB", space: 8 } },
      children: [run(website?.name || "Website", { size: 32, color: "334155" })],
    }),
    labelValue("Website URL", website?.url || scan.pageUrl || "—"),
    labelValue("Scan date", dateText),
    labelValue("Scan reference", String(scan._id)),
    labelValue("Total issues found", String(findings.length)),
    new Paragraph({ children: [new PageBreak()] })
  );

  /* ---- Executive summary ---- */
  body.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [run("1. Executive summary", { bold: true, size: 32, color: "0F172A" })] }));

  const verdict =
    counts.critical + counts.high > 0
      ? `This scan found ${counts.critical + counts.high} high-priority issue(s) that should be fixed first, followed by ${counts.medium + counts.low} lower-priority improvements.`
      : findings.length > 0
        ? `No high-priority problems were found. ${findings.length} improvement(s) are recommended to polish quality.`
        : "No issues were detected by the automated checks. The website passed all scanned rules.";
  body.push(para(verdict, { spacing: { after: 200 } }));

  const colW = [2400, 1200];
  body.push(
    new Table({
      width: { size: 3600, type: WidthType.DXA },
      columnWidths: colW,
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({ children: [cell("Severity", { width: colW[0], bg: "0F172A", bold: true, color: "FFFFFF" }), cell("Issues", { width: colW[1], bg: "0F172A", bold: true, color: "FFFFFF", align: AlignmentType.CENTER })] }),
        ...ORDER.map((s) =>
          new TableRow({
            children: [
              cell(SEVERITY[s].label, { width: colW[0], bg: SEVERITY[s].bg, bold: true, color: SEVERITY[s].color }),
              cell(counts[s], { width: colW[1], align: AlignmentType.CENTER }),
            ],
          })
        ),
      ],
    }),
    para("", { spacing: { after: 160 } })
  );

  const ls = scan.linkSummary || {};
  body.push(
    para([run("Link health: ", { bold: true, size: 21 }), run(`${ls.totalLinks ?? 0} unique links found · ${ls.checkedLinks ?? 0} checked · ${ls.workingLinks ?? 0} working · ${ls.brokenLinks ?? 0} broken · ${ls.blockedLinks ?? 0} blocked · ${ls.notCheckedLinks ?? 0} not checked · ${ls.skippedLinks ?? 0} skipped.`, { size: 21 })]),
    para([run("Scan scope: ", { bold: true, size: 20 }), run("Automated checks cover every accessible page declared in sitemap.xml, where a sitemap was available.", { size: 20, color: "64748B" })], { spacing: { after: 160 } })
  );

  if ((scan.pages || []).length > 0) {
    body.push(
      new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 160, after: 80 }, children: [run("Pages inspected", { bold: true, size: 24 })] })
    );
    for (const page of scan.pages) {
      body.push(para([
        run(String(page.url), { size: 19, color: "2563EB" }),
        run(`  ·  HTTP ${page.statusCode || "—"}  ·  ${page.issueCount || 0} issue(s)`, { size: 19 }),
      ]));
    }
  }

  const overview = scan.pageScreenshot ? await readImage(path.join(scanDir, scan.pageScreenshot)) : null;
  if (overview) {
    body.push(
      new Paragraph({ spacing: { before: 200, after: 60 }, keepNext: true, children: [run("Page as scanned", { bold: true, size: 24 })] }),
      ...imageParagraph(overview, "Figure 1 – Screenshot of the scanned page (desktop, 1366 px wide)")
    );
  }
  body.push(new Paragraph({ children: [new PageBreak()] }));

  /* ---- Findings ---- */
  body.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [run("2. Detailed findings", { bold: true, size: 32, color: "0F172A" })] }));

  if (findings.length === 0) {
    body.push(para("No issues were detected."));
  }

  let n = 0;
  let currentFindingPage = "";
  for (const f of findings) {
    n += 1;
    const sev = SEVERITY[f.severity] || SEVERITY.info;
    const findingPage = f.pageUrl || f.elementUrl || "Page not specified";
    if (findingPage !== currentFindingPage) {
      currentFindingPage = findingPage;
      body.push(new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 240, after: 80 },
        children: [run(`Page: ${findingPage}`, { bold: true, size: 24, color: "2563EB" })],
      }));
    }

    body.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        keepNext: true,
        spacing: { before: 320, after: 80 },
        children: [
          run(`${n}. ${f.title}  `, { bold: true, size: 26, color: "0F172A" }),
          run(` ${sev.label} `, { bold: true, size: 18, color: sev.color, shading: { type: ShadingType.CLEAR, fill: sev.bg, color: "auto" } }),
        ],
      }),
      para([run("Category: ", { bold: true, size: 20 }), run(f.category, { size: 20 }), run("    Occurrences: ", { bold: true, size: 20 }), run(String(f.affectedCount || 1), { size: 20 })], { keepNext: true }),
      para(f.description || "", { keepNext: true })
    );

    const location = f.elementUrl || f.pageUrl;
    if (location) body.push(para([run("Location: ", { bold: true, size: 20 }), run(location, { size: 20, color: "2563EB" })], { keepNext: true }));

    if (f.evidence) {
      body.push(
        para([run("Evidence", { bold: true, size: 20 })], { keepNext: true, spacing: { after: 40 } }),
        ...f.evidence.split("\n").slice(0, 8).map(
          (line, i, arr) =>
            new Paragraph({
              keepNext: i === arr.length - 1 ? !!f.screenshot : true,
              spacing: { after: 0 },
              shading: { type: ShadingType.CLEAR, fill: "F1F5F9", color: "auto" },
              children: [run(line.length > 160 ? line.slice(0, 157) + "…" : line, { font: "Consolas", size: 17, color: "334155" })],
            })
        )
      );
    }

    if (f.screenshot) {
      const img = await readImage(path.join(scanDir, f.screenshot));
      if (img) {
        body.push(
          ...imageParagraph(img, `Figure ${n + 1} – Issue highlighted in red on the live page`)
        );
      }
    }

    body.push(
      new Paragraph({
        spacing: { before: 60, after: 160 },
        shading: { type: ShadingType.CLEAR, fill: "ECFDF5", color: "auto" },
        border: { left: { style: BorderStyle.SINGLE, size: 24, color: "10B981", space: 6 } },
        children: [run("How to fix: ", { bold: true, size: 21, color: "065F46" }), run(f.recommendation || "Review and correct this item.", { size: 21, color: "065F46" })],
      })
    );
  }

  body.push(
    new Paragraph({ spacing: { before: 400 }, children: [run("Automated checks cover accessible pages declared in sitemap.xml. Findings are grouped by their affected page and de-duplicated within that page.", { italics: true, size: 18, color: "64748B" })] })
  );

  const doc = new Document({
    creator: "DViO QA",
    title: `QA Report – ${website?.name || ""}`,
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [
      {
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1200, left: 1300, right: 1300 } } },
        headers: {
          default: new Header({
            children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [run(`DViO QA · ${website?.name || ""}`, { size: 17, color: "94A3B8" })] })],
          }),
        },
        footers: {
          default: new Footer({
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run("Page ", { size: 17, color: "94A3B8" }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 17, color: "94A3B8" })] })],
          }),
        },
        children: body,
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  await fs.writeFile(path.join(scanDir, fileName), buffer);
  return fileName;
};
