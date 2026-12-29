import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as XLSX from 'xlsx';
import type { DocumentItem } from '../types/document';
import { countWords } from './fileHelpers';

const NOW = Date.now();
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function buildSampleWorkbookBuffer(): ArrayBuffer {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Executive Summary
  const summaryRows: Array<Array<string | number>> = [
    ['Category', 'Q1 2026', 'Q2 2026', 'Q3 2026', 'Q4 2026', 'FY Total', 'YoY Change'],
    ['Enterprise Subscriptions', 425000, 468000, 512000, 574000, 1979000, '18.4%'],
    ['Advisory Services', 142000, 158000, 171000, 194000, 665000, '12.1%'],
    ['Training & Onboarding', 64000, 72000, 69000, 88000, 293000, '9.6%'],
    ['Licensing Revenue', 98000, 104000, 112000, 121000, 435000, '7.2%'],
    ['Total Gross Revenue', 729000, 802000, 864000, 977000, 3372000, '14.8%'],
    ['Operating Costs', 482000, 511000, 534000, 569000, 2096000, '6.3%'],
    ['Net Operating Income', 247000, 291000, 330000, 408000, 1276000, '32.2%'],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  // Attach real Excel formulas & currency formatting
  const currencyFmt = '$#,##0';
  for (let r = 2; r <= 8; r++) {
    for (let c = 1; c <= 5; c++) {
      const addr = XLSX.utils.encode_cell({ r: r - 1, c });
      if (wsSummary[addr]) {
        wsSummary[addr].z = currencyFmt;
      }
    }
    const fAddr = `F${r}`;
    if (wsSummary[fAddr]) {
      wsSummary[fAddr].f = `SUM(B${r}:E${r})`;
      wsSummary[fAddr].z = currencyFmt;
    }
  }
  for (let colIdx = 1; colIdx <= 5; colIdx++) {
    const colLetter = XLSX.utils.encode_col(colIdx);
    const revAddr = `${colLetter}6`;
    wsSummary[revAddr].f = `SUM(${colLetter}2:${colLetter}5)`;
    const netAddr = `${colLetter}8`;
    wsSummary[netAddr].f = `${colLetter}6-${colLetter}7`;
  }
  wsSummary['!cols'] = [
    { wpx: 210 },
    { wpx: 105 },
    { wpx: 105 },
    { wpx: 105 },
    { wpx: 105 },
    { wpx: 118 },
    { wpx: 100 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Executive Summary');

  // Sheet 2: Department Expenses
  const deptRows: Array<Array<string | number>> = [
    ['Department', 'Budget', 'Actual Spend', 'Variance', 'Utilization', 'Cost Owner'],
    ['Engineering', 640000, 612400, 27600, '95.7%', 'R. Rahman'],
    ['Operations', 310000, 298200, 11800, '96.2%', 'M. Hossain'],
    ['Marketing', 280000, 264800, 15200, '94.6%', 'S. Ahmed'],
    ['Sales & Accounts', 390000, 381500, 8500, '97.8%', 'T. Chowdhury'],
    ['Legal & Compliance', 145000, 132900, 12100, '91.7%', 'N. Karim'],
    ['Human Resources', 165000, 158700, 6300, '96.2%', 'F. Islam'],
    ['Facilities & IT', 215000, 207500, 7500, '96.5%', 'K. Uddin'],
    ['Research & Development', 185000, 174200, 10800, '94.2%', 'A. Siddiqui'],
  ];
  const wsDept = XLSX.utils.aoa_to_sheet(deptRows);
  for (let r = 2; r <= deptRows.length; r++) {
    wsDept[`B${r}`].z = currencyFmt;
    wsDept[`C${r}`].z = currencyFmt;
    wsDept[`D${r}`].f = `B${r}-C${r}`;
    wsDept[`D${r}`].z = currencyFmt;
  }
  wsDept['!cols'] = [
    { wpx: 190 },
    { wpx: 112 },
    { wpx: 118 },
    { wpx: 110 },
    { wpx: 98 },
    { wpx: 135 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDept, 'Department Expenses');

  // Sheet 3: Monthly Revenue
  const monthlyRows: Array<Array<string | number>> = [
    ['Month', 'Subscriptions', 'Services', 'Licensing', 'Monthly Total', 'Target'],
    ['January', 138000, 45000, 31000, 214000, 210000],
    ['February', 141000, 47000, 33000, 221000, 218000],
    ['March', 146000, 50000, 34000, 230000, 225000],
    ['April', 152000, 51000, 34000, 237000, 232000],
    ['May', 156000, 53000, 35000, 244000, 240000],
    ['June', 160000, 54000, 35000, 249000, 245000],
    ['July', 167000, 56000, 36000, 259000, 252000],
    ['August', 170000, 57000, 38000, 265000, 260000],
    ['September', 175000, 58000, 38000, 271000, 268000],
    ['October', 184000, 62000, 39000, 285000, 278000],
    ['November', 192000, 64000, 40000, 296000, 288000],
    ['December', 198000, 68000, 42000, 308000, 298000],
  ];
  const wsMonthly = XLSX.utils.aoa_to_sheet(monthlyRows);
  for (let r = 2; r <= monthlyRows.length; r++) {
    for (const col of ['B', 'C', 'D', 'E', 'F']) {
      wsMonthly[`${col}${r}`].z = currencyFmt;
    }
    wsMonthly[`E${r}`].f = `SUM(B${r}:D${r})`;
  }
  wsMonthly['!cols'] = [
    { wpx: 120 },
    { wpx: 120 },
    { wpx: 110 },
    { wpx: 110 },
    { wpx: 120 },
    { wpx: 110 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMonthly, 'Monthly Revenue');

  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
}

async function buildSamplePdfBuffer(): Promise<ArrayBuffer> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle('Annual Governance Report 2026');
  pdfDoc.setAuthor('Meridian Advisory Group');
  pdfDoc.setSubject('Board Governance and Compliance Review');

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const ink = rgb(0.07, 0.09, 0.15);
  const muted = rgb(0.39, 0.44, 0.5);
  const accent = rgb(0.12, 0.23, 0.37);
  const rule = rgb(0.86, 0.88, 0.91);
  const tint = rgb(0.95, 0.96, 0.98);

  const pageW = 612;
  const pageH = 792;
  const margin = 52;
  const totalPages = 4;

  const drawChrome = (page: ReturnType<typeof pdfDoc.addPage>, pageNum: number, sectionLabel: string) => {
    // Top subtle hairline bar
    page.drawRectangle({ x: 0, y: pageH - 6, width: pageW, height: 6, color: accent });
    page.drawText('MERIDIAN ADVISORY GROUP', {
      x: margin,
      y: pageH - 36,
      size: 8.5,
      font: fontBold,
      color: accent,
    });
    page.drawText(sectionLabel, {
      x: pageW - margin - fontRegular.widthOfTextAtSize(sectionLabel, 8.5),
      y: pageH - 36,
      size: 8.5,
      font: fontRegular,
      color: muted,
    });
    page.drawLine({
      start: { x: margin, y: pageH - 46 },
      end: { x: pageW - margin, y: pageH - 46 },
      thickness: 0.75,
      color: rule,
    });

    // Footer
    page.drawLine({
      start: { x: margin, y: 48 },
      end: { x: pageW - margin, y: 48 },
      thickness: 0.75,
      color: rule,
    });
    page.drawText('Annual Governance Report 2026 — Confidential Board Edition', {
      x: margin,
      y: 34,
      size: 8,
      font: fontRegular,
      color: muted,
    });
    const footerRight = `Page ${pageNum} of ${totalPages}`;
    page.drawText(footerRight, {
      x: pageW - margin - fontRegular.widthOfTextAtSize(footerRight, 8),
      y: 34,
      size: 8,
      font: fontBold,
      color: ink,
    });
  };

  // Page 1 — Cover & Executive Summary
  const p1 = pdfDoc.addPage([pageW, pageH]);
  drawChrome(p1, 1, 'Executive Briefing');

  p1.drawText('2026 Annual', { x: margin, y: 650, size: 32, font: fontBold, color: ink });
  p1.drawText('Governance Report', { x: margin, y: 612, size: 32, font: fontBold, color: accent });
  p1.drawText('Oversight framework, audit findings, risk posture, and operational targets.', {
    x: margin,
    y: 580,
    size: 12,
    font: fontRegular,
    color: muted,
  });

  // Summary strip
  p1.drawRectangle({ x: margin, y: 482, width: pageW - margin * 2, height: 74, color: tint, borderColor: rule, borderWidth: 0.75 });
  const kpis = [
    { label: 'COMPLIANCE RATE', value: '99.2%' },
    { label: 'AUDIT FINDINGS', value: '0 Critical' },
    { label: 'BOARD MEETINGS', value: '12 Held' },
    { label: 'POLICY REVIEWS', value: '28 Signed' },
  ];
  kpis.forEach((k, idx) => {
    const x = margin + 18 + idx * 124;
    p1.drawText(k.label, { x, y: 530, size: 7.5, font: fontBold, color: muted });
    p1.drawText(k.value, { x, y: 504, size: 15, font: fontBold, color: accent });
  });

  // Executive overview prose
  p1.drawText('1. Executive Summary', { x: margin, y: 440, size: 14, font: fontBold, color: ink });
  const p1Paragraphs = [
    'During fiscal year 2026, Meridian Advisory Group maintained uninterrupted compliance across all',
    'statutory reporting deadlines, internal audit reviews, and information security assessments. Board',
    'committees convened on schedule to review capital allocation, vendor resilience, and long-term',
    'sustainability commitments across every regional office.',
    '',
    'This report consolidates key governance indicators verified by external auditors, summarizes',
    'departmental controls implemented throughout the year, and outlines measurable oversight priorities',
    'adopted for fiscal year 2027. Full financial schedules are maintained in the companion workbook.',
  ];
  let y = 414;
  for (const line of p1Paragraphs) {
    if (line === '') {
      y -= 10;
      continue;
    }
    p1.drawText(line, { x: margin, y, size: 10.5, font: fontRegular, color: ink });
    y -= 17;
  }

  p1.drawText('Key Highlights', { x: margin, y: 245, size: 12, font: fontBold, color: ink });
  const bullets = [
    'Zero material audit exceptions recorded in independent FY 2026 review.',
    'Updated Data Retention & Privacy Charter approved unanimously in Q2.',
    'Automated vendor risk scoring reduced onboarding review time by 34%.',
    'Independent director representation increased to 60% of the Board.',
  ];
  y = 220;
  for (const b of bullets) {
    p1.drawCircle({ x: margin + 5, y: y + 3, size: 2.2, color: accent });
    p1.drawText(b, { x: margin + 16, y, size: 10.2, font: fontRegular, color: ink });
    y -= 20;
  }

  p1.drawText('Prepared by Office of the Corporate Secretary  ·  December 2026', {
    x: margin,
    y: 92,
    size: 9,
    font: fontRegular,
    color: muted,
  });

  // Page 2 — Committee Structure & Attendance
  const p2 = pdfDoc.addPage([pageW, pageH]);
  drawChrome(p2, 2, 'Board Committees');

  p2.drawText('2. Committee Oversight & Attendance', { x: margin, y: 702, size: 15, font: fontBold, color: ink });
  p2.drawText(
    'Attendance and formal review output for standing committees across twelve monthly sessions.',
    { x: margin, y: 680, size: 10, font: fontRegular, color: muted }
  );

  // Table Header
  const tableTop = 640;
  const colX = [margin, margin + 180, margin + 275, margin + 355, margin + 430];
  p2.drawRectangle({ x: margin, y: tableTop - 4, width: pageW - margin * 2, height: 26, color: accent });
  ['Committee', 'Chair', 'Sessions', 'Attendance', 'Status'].forEach((h, i) => {
    p2.drawText(h, { x: colX[i] + 8, y: tableTop + 5, size: 9, font: fontBold, color: rgb(1, 1, 1) });
  });

  const rows = [
    ['Audit & Assurance', 'Dr. R. Rahman', '12', '98.5%', 'Complete'],
    ['Risk & Compliance', 'S. Ahmed', '12', '96.0%', 'Complete'],
    ['Compensation & Talent', 'T. Chowdhury', '8', '97.2%', 'Complete'],
    ['Technology Governance', 'M. Hossain', '6', '100.0%', 'Complete'],
    ['Nominating Committee', 'N. Karim', '4', '95.8%', 'Complete'],
  ];

  rows.forEach((row, idx) => {
    const ry = tableTop - 30 - idx * 28;
    if (idx % 2 === 1) {
      p2.drawRectangle({ x: margin, y: ry - 4, width: pageW - margin * 2, height: 28, color: tint });
    }
    row.forEach((cell, i) => {
      p2.drawText(cell, {
        x: colX[i] + 8,
        y: ry + 6,
        size: 9.5,
        font: i === 0 ? fontBold : fontRegular,
        color: ink,
      });
    });
    p2.drawLine({
      start: { x: margin, y: ry - 4 },
      end: { x: pageW - margin, y: ry - 4 },
      thickness: 0.5,
      color: rule,
    });
  });

  // Visual bar chart: Quarterly Compliance Index
  p2.drawText('Quarterly Compliance Verification Score (%)', { x: margin, y: 425, size: 12, font: fontBold, color: ink });
  const bars = [
    { label: 'Q1 2026', val: 97.4 },
    { label: 'Q2 2026', val: 98.1 },
    { label: 'Q3 2026', val: 98.9 },
    { label: 'Q4 2026', val: 99.2 },
  ];
  bars.forEach((bar, i) => {
    const by = 382 - i * 38;
    p2.drawText(bar.label, { x: margin, y: by + 5, size: 9.5, font: fontBold, color: ink });
    p2.drawRectangle({ x: margin + 76, y: by, width: 360, height: 18, color: tint });
    const fillW = Math.round(((bar.val - 90) / 10) * 360);
    p2.drawRectangle({ x: margin + 76, y: by, width: fillW, height: 18, color: accent });
    p2.drawText(`${bar.val.toFixed(1)}%`, { x: margin + 450, y: by + 5, size: 9.5, font: fontBold, color: accent });
  });

  p2.drawText('Governance Review Note', { x: margin, y: 205, size: 11.5, font: fontBold, color: ink });
  const p2Note = [
    'All quarterly policy certifications were completed prior to the 15th business day following',
    'period close. Minor documentation observations identified in Q1 were fully remediated and',
    'verified closed during the mid-year internal audit cycle.',
  ];
  y = 182;
  for (const line of p2Note) {
    p2.drawText(line, { x: margin, y, size: 10, font: fontRegular, color: muted });
    y -= 16;
  }

  // Page 3 — Risk Matrix & Internal Controls
  const p3 = pdfDoc.addPage([pageW, pageH]);
  drawChrome(p3, 3, 'Risk & Controls');

  p3.drawText('3. Enterprise Risk Posture', { x: margin, y: 702, size: 15, font: fontBold, color: ink });
  p3.drawText(
    'Assessment of primary operational, financial, regulatory, and cybersecurity controls.',
    { x: margin, y: 680, size: 10, font: fontRegular, color: muted }
  );

  const risks = [
    {
      domain: 'Information Security & Privacy',
      rating: 'Low Residual Risk',
      desc: 'Annual penetration testing completed with zero unpatched critical vulnerabilities. Role-based access reviews executed quarterly across all core systems.',
    },
    {
      domain: 'Financial Reporting Controls',
      rating: 'Low Residual Risk',
      desc: 'Segregation of duties enforced across treasury, procurement, and reconciliation workflows. Dual-approval thresholds reviewed annually by Audit Committee.',
    },
    {
      domain: 'Third-Party Vendor Resilience',
      rating: 'Moderate Residual Risk',
      desc: 'Tier-1 supplier audits updated for continuity planning. Backup service level agreements verified for 99.95% uptime commitment.',
    },
    {
      domain: 'Regulatory & Statutory Change',
      rating: 'Low Residual Risk',
      desc: 'Dedicated legal tracking register monitors regional disclosure standards, labor compliance updates, and cross-border data transfer requirements.',
    },
  ];

  y = 636;
  for (const r of risks) {
    p3.drawRectangle({ x: margin, y: y - 76, width: pageW - margin * 2, height: 88, color: tint, borderColor: rule, borderWidth: 0.75 });
    p3.drawText(r.domain, { x: margin + 16, y: y - 10, size: 11.5, font: fontBold, color: ink });
    p3.drawText(r.rating, {
      x: pageW - margin - 16 - fontBold.widthOfTextAtSize(r.rating, 8.5),
      y: y - 9,
      size: 8.5,
      font: fontBold,
      color: accent,
    });
    const words = r.desc.split(' ');
    let cur = '';
    let ly = y - 32;
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (fontRegular.widthOfTextAtSize(test, 9.5) > pageW - margin * 2 - 36) {
        p3.drawText(cur, { x: margin + 16, y: ly, size: 9.5, font: fontRegular, color: muted });
        cur = w;
        ly -= 14;
      } else {
        cur = test;
      }
    }
    if (cur) p3.drawText(cur, { x: margin + 16, y: ly, size: 9.5, font: fontRegular, color: muted });
    y -= 114;
  }

  // Page 4 — FY 2027 Priorities & Sign-off
  const p4 = pdfDoc.addPage([pageW, pageH]);
  drawChrome(p4, 4, 'Forward Priorities');

  p4.drawText('4. Strategic Governance Priorities for 2027', { x: margin, y: 702, size: 15, font: fontBold, color: ink });
  const priorities = [
    ['Q1 2027', 'Continuous Audit Automation', 'Expand automated ledger reconciliation checks to cover 100% of subsidiary entities.'],
    ['Q2 2027', 'Vendor Continuity Drills', 'Conduct tabletop recovery exercises with all five mission-critical infrastructure vendors.'],
    ['Q3 2027', 'Sustainability Disclosures', 'Publish verified baseline Scope 1 and Scope 2 operational metrics in annual disclosures.'],
    ['Q4 2027', 'Board Skills Assessment', 'Complete triennial independent board effectiveness evaluation and succession refresh.'],
  ];

  y = 650;
  priorities.forEach(([qtr, title, body]) => {
    p4.drawText(qtr, { x: margin, y, size: 9, font: fontBold, color: accent });
    p4.drawText(title, { x: margin + 78, y, size: 11.5, font: fontBold, color: ink });
    p4.drawText(body, { x: margin + 78, y: y - 18, size: 9.8, font: fontRegular, color: muted });
    p4.drawLine({ start: { x: margin, y: y - 34 }, end: { x: pageW - margin, y: y - 34 }, thickness: 0.5, color: rule });
    y -= 64;
  });

  // Approval block
  p4.drawText('Formal Adoption & Sign-Off', { x: margin, y: 310, size: 12, font: fontBold, color: ink });
  p4.drawText(
    'This report has been reviewed and approved by the Board of Directors for internal circulation.',
    { x: margin, y: 288, size: 10, font: fontRegular, color: muted }
  );

  p4.drawLine({ start: { x: margin, y: 210 }, end: { x: margin + 210, y: 210 }, thickness: 0.9, color: ink });
  p4.drawText('Dr. Rafiqul Rahman', { x: margin, y: 194, size: 10, font: fontBold, color: ink });
  p4.drawText('Chair, Audit & Assurance Committee', { x: margin, y: 180, size: 8.5, font: fontRegular, color: muted });

  p4.drawLine({ start: { x: margin + 280, y: 210 }, end: { x: margin + 490, y: 210 }, thickness: 0.9, color: ink });
  p4.drawText('Nadia Karim', { x: margin + 280, y: 194, size: 10, font: fontBold, color: ink });
  p4.drawText('Corporate Secretary & Legal Counsel', { x: margin + 280, y: 180, size: 8.5, font: fontRegular, color: muted });

  const bytes = await pdfDoc.save();
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

const SAMPLE_AGREEMENT_HTML = `
<h1>Master Service Agreement</h1>
<p style="font-size: 0.85em; color: #5B6472; margin-bottom: 1.25em;">Ref: MSA-2026-0418 &nbsp;·&nbsp; Effective: Jan 1, 2027 &nbsp;·&nbsp; Commercial Arbitration</p>
<p>This Master Service Agreement (the “Agreement”) is entered into between <strong>Meridian Advisory Group Ltd.</strong> (“Provider”) and the undersigned enterprise client (“Client”) governing the delivery of consulting, analytics, and operational support services.</p>

<h2 id="scope-of-services">1. Scope of Services</h2>
<p>Provider shall perform the professional deliverables described in one or more executed Statements of Work (“SOW”). Each SOW shall specify timelines, acceptance criteria, designated leads, and fee schedules.</p>
<ul>
  <li>Dedicated project leadership and weekly executive progress briefings.</li>
  <li>Documentation of all workflows, templates, and operational handoff guides.</li>
  <li>Reasonable post-delivery support during the agreed thirty-day transition window.</li>
</ul>

<h2 id="deliverables-schedule">2. Deliverables &amp; Fee Schedule</h2>
<p>Standard fees are invoiced monthly on a net-thirty (30) day basis following receipt of an undisputed invoice. Out-of-pocket travel expenses require prior written approval.</p>
<table>
  <thead>
    <tr>
      <th>Workstream</th>
      <th>Primary Deliverable</th>
      <th>Timeline</th>
      <th>Fee (USD)</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Phase 1 — Discovery</td>
      <td>Stakeholder Audit &amp; Charter</td>
      <td>Weeks 1–3</td>
      <td>$18,500</td>
    </tr>
    <tr>
      <td>Phase 2 — Implementation</td>
      <td>Reporting System &amp; Templates</td>
      <td>Weeks 4–9</td>
      <td>$42,000</td>
    </tr>
    <tr>
      <td>Phase 3 — Enablement</td>
      <td>Team Training &amp; Handover</td>
      <td>Weeks 10–12</td>
      <td>$14,500</td>
    </tr>
  </tbody>
</table>

<h2 id="confidentiality">3. Confidentiality &amp; Data Handling</h2>
<p>Each party agrees to protect all non-public business, financial, and technical information disclosed during the engagement using the same standard of care applied to its own confidential records, and in no event less than reasonable care.</p>
<blockquote>“Confidential Information shall be used strictly to fulfill obligations under an active Statement of Work and shall not be shared with external third parties without prior written consent.”</blockquote>
<p>Upon termination of the Agreement, Provider shall return or securely delete Client data files within fifteen (15) business days, excluding copies retained strictly for statutory archival obligations.</p>

<h2 id="intellectual-property">4. Intellectual Property</h2>
<p>Upon full payment of applicable fees, Client shall own all custom deliverables created exclusively for Client under a Statement of Work. Provider retains ownership of pre-existing methodologies, software libraries, and generalized analytical frameworks.</p>

<h2 id="term-and-termination">5. Term &amp; Termination</h2>
<p>This Agreement remains in effect for an initial term of twelve (12) months and renews annually unless either party delivers written notice of non-renewal at least thirty (30) days prior to the renewal date. Either party may terminate for cause upon thirty (30) days written notice if a material breach remains uncured.</p>

<h2 id="signatures">6. Authorization</h2>
<p>By executing an accompanying Statement of Work referencing <code>MSA-2026-0418</code>, both parties acknowledge having read, understood, and accepted the terms set forth herein.</p>
`;

const SAMPLE_STRATEGY_MD = `# Quarterly Operations Memo

**Date:** December 29, 2026  
**Prepared for:** Leadership & Operations Team  
**Subject:** Q1 2027 Reading & Document Workflow Priorities

## Overview

As our regional teams collaborate increasingly from mobile devices, consolidating document review into a single, distraction-free workspace reduces context switching and improves turnaround time on approvals.

## Operational Priorities

1. **Unified Document Review** — Standardize board briefs, vendor agreements, and quarterly reports in searchable PDF and DOCX formats.
2. **Transparent Financial Tracking** — Circulate reconciled Excel workbooks with clear formula traceability across all cost centers.
3. **Offline Field Readiness** — Ensure critical reference documents open reliably on mobile connections without login delays.

## Q1 Target Benchmarks

| Initiative | Current Baseline | Q1 Target | Owner |
| --- | --- | --- | --- |
| Contract review cycle | 4.2 business days | 2.5 business days | Legal Ops |
| Monthly close workbook | Day 6 post-close | Day 4 post-close | Finance |
| Field briefing access | 3 separate apps | 1 unified reader | Operations |

## Review Notes

> Simplicity and clarity are essential for formal work. Every screen should emphasize legible typography, calm neutral surfaces, and immediate access to content.

- Keep file names descriptive with quarter and year (\`YYYY-QN\`).
- Star actively reviewed agreements and financial workbooks for quick return.
- Export filtered spreadsheet subsets as CSV whenever sharing summaries externally.

---

*Next scheduled operations review: January 14, 2027.*
`;

export async function createSampleDocuments(): Promise<DocumentItem[]> {
  const xlsxBuffer = buildSampleWorkbookBuffer();
  const pdfBuffer = await buildSamplePdfBuffer();

  const agreementPlain = SAMPLE_AGREEMENT_HTML.replace(/<[^>]+>/g, ' ');
  const agreementWords = countWords(agreementPlain);
  const strategyWords = countWords(SAMPLE_STRATEGY_MD);

  return [
    {
      id: 'sample-pdf-governance',
      name: 'Annual Governance Report 2026.pdf',
      extension: 'pdf',
      category: 'pdf',
      sizeBytes: pdfBuffer.byteLength,
      updatedAt: NOW - 2 * HOUR,
      lastOpenedAt: NOW - 35 * 60_000,
      starred: true,
      source: 'sample',
      metaSummary: '4 pages',
      data: pdfBuffer,
    },
    {
      id: 'sample-xlsx-financial',
      name: 'Q4 Financial Summary 2026.xlsx',
      extension: 'xlsx',
      category: 'spreadsheet',
      sizeBytes: xlsxBuffer.byteLength,
      updatedAt: NOW - 6 * HOUR,
      lastOpenedAt: NOW - 3 * HOUR,
      starred: true,
      source: 'sample',
      metaSummary: '3 sheets',
      data: xlsxBuffer,
    },
    {
      id: 'sample-docx-agreement',
      name: 'Service Agreement Template.docx',
      extension: 'docx',
      category: 'document',
      sizeBytes: new Blob([SAMPLE_AGREEMENT_HTML]).size * 6,
      updatedAt: NOW - 1 * DAY,
      lastOpenedAt: NOW - 18 * HOUR,
      starred: false,
      source: 'sample',
      metaSummary: `${agreementWords} words`,
      htmlContent: SAMPLE_AGREEMENT_HTML,
      textContent: agreementPlain,
    },
    {
      id: 'sample-md-strategy',
      name: 'Quarterly Operations Memo.md',
      extension: 'md',
      category: 'document',
      sizeBytes: new Blob([SAMPLE_STRATEGY_MD]).size,
      updatedAt: NOW - 3 * DAY,
      lastOpenedAt: null,
      starred: false,
      source: 'sample',
      metaSummary: `${strategyWords} words`,
      textContent: SAMPLE_STRATEGY_MD,
    },
  ];
}
