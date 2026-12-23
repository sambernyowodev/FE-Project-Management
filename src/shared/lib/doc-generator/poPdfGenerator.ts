import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { PurchaseOrder } from '@/modules/purchase-orders/types';
import type { ProjectActivity } from '@/modules/projects/types';
import { formatDate } from '@/shared/lib/formatter';
import { calculateProjectSchedule } from '@/shared/lib/project-calculations';

export interface ProjectTimelineAttachment {
  projectId: string;
  projectName: string;
  allocatedMandays: number;
  actualMandays: number;
  progressPct: number;
  remarks: string;
  activities: ProjectActivity[];
}

interface OrderedActivityRow {
  numberLabel: string;
  activityName: string;
  mandays: number;
  scheduleLabel: string;
  isParent: boolean;
}

const PAGE_MARGIN_X = 14;
const PRINTABLE_WIDTH = 182; // A4 Portrait (210mm) - 2 * 14mm
const PRIMARY_RGB: [number, number, number] = [0, 61, 155];
const SLATE_TEXT_RGB: [number, number, number] = [19, 27, 46];
const MUTED_TEXT_RGB: [number, number, number] = [80, 95, 118];
const SURFACE_LOW_RGB: [number, number, number] = [242, 243, 255];
const BORDER_RGB: [number, number, number] = [195, 198, 214];

function formatCurrencyIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

function formatScheduleRange(start?: string | null, end?: string | null): string {
  const s = start ? formatDate(start, 'short') : '-';
  const e = end ? formatDate(end, 'short') : '-';
  if (s === '-' && e === '-') return '-';
  if (s === e) return s;
  return `${s} - ${e}`;
}

function buildOrderedActivityRows(activities: ProjectActivity[]): OrderedActivityRow[] {
  const sorted = [...activities].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const childrenByParent = new Map<string, ProjectActivity[]>();
  const roots: ProjectActivity[] = [];
  const allIds = new Set(sorted.map((a) => a.id));

  for (const act of sorted) {
    if (act.parentId && allIds.has(act.parentId)) {
      const list = childrenByParent.get(act.parentId) ?? [];
      list.push(act);
      childrenByParent.set(act.parentId, list);
    } else {
      roots.push(act);
    }
  }

  const rows: OrderedActivityRow[] = [];
  roots.forEach((root, rootIdx) => {
    const rootNum = `${rootIdx + 1}`;
    const children = childrenByParent.get(root.id) ?? [];
    const hasChildren = children.length > 0;

    rows.push({
      numberLabel: rootNum,
      activityName: root.activityName || '-',
      mandays: Math.round(Number(root.mandays) || 0),
      scheduleLabel: formatScheduleRange(root.actualStart || root.startDate, root.actualEnd || root.endDate),
      isParent: hasChildren,
    });

    children.forEach((child, childIdx) => {
      rows.push({
        numberLabel: `${rootNum}.${childIdx + 1}`,
        activityName: `   ${child.activityName || '-'}`,
        mandays: Math.round(Number(child.mandays) || 0),
        scheduleLabel: formatScheduleRange(child.actualStart || child.startDate, child.actualEnd || child.endDate),
        isParent: false,
      });
    });
  });

  return rows;
}

function drawSectionTitle(doc: jsPDF, title: string, y: number): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...PRIMARY_RGB);
  doc.text(title, PAGE_MARGIN_X, y);

  doc.setDrawColor(...BORDER_RGB);
  doc.setLineWidth(0.3);
  doc.line(PAGE_MARGIN_X, y + 2, PAGE_MARGIN_X + PRINTABLE_WIDTH, y + 2);
  return y + 6;
}

function drawSummaryPage(doc: jsPDF, po: PurchaseOrder): void {
  const generatedLabel = formatDate(new Date(), 'short');

  // Top Header Bar
  doc.setFillColor(...PRIMARY_RGB);
  doc.rect(0, 0, 210, 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('PURCHASE ORDER SUMMARY', PAGE_MARGIN_X, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`${po.poNumber}  |  ${po.poName}`, PAGE_MARGIN_X, 19);

  doc.setFontSize(8);
  doc.text(`Generated: ${generatedLabel}`, PAGE_MARGIN_X + PRINTABLE_WIDTH, 12, { align: 'right' });

  let cursorY = 34;

  // PO Details Metadata Table
  cursorY = drawSectionTitle(doc, '1. Purchase Order Information', cursorY);

  const periodStr = formatScheduleRange(po.startDate, po.endDate);
  autoTable(doc, {
    startY: cursorY,
    margin: { left: PAGE_MARGIN_X, right: PAGE_MARGIN_X },
    tableWidth: PRINTABLE_WIDTH,
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: SLATE_TEXT_RGB,
      lineColor: BORDER_RGB,
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { cellWidth: 34, fontStyle: 'bold', fillColor: SURFACE_LOW_RGB, textColor: MUTED_TEXT_RGB },
      1: { cellWidth: 57 },
      2: { cellWidth: 34, fontStyle: 'bold', fillColor: SURFACE_LOW_RGB, textColor: MUTED_TEXT_RGB },
      3: { cellWidth: 57 },
    },
    body: [
      ['PO Number', po.poNumber || '-', 'Company', po.company?.name || po.customer || '-'],
      ['PO Name', po.poName || '-', 'Department', po.department?.name || '-'],
      ['Period', periodStr, 'Total Value', formatCurrencyIdr(po.totalAmount || 0)],
      [
        'Description',
        { content: po.description || '-', colSpan: 3 },
      ],
    ],
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Mandays KPI Summary Strip
  cursorY = drawSectionTitle(doc, '2. Mandays Overview', cursorY);

  const usedMandays = po.usedMandays ?? 0;
  const remainingMandays = po.remainingUsedMandays ?? (po.totalMandays - usedMandays);
  const kpiBoxWidth = (PRINTABLE_WIDTH - 9) / 4;
  const kpis = [
    { label: 'TOTAL PO MANDAYS', value: `${po.totalMandays || 0} md`, sub: `Allocated: ${po.allocatedMandays ?? 0} md` },
    { label: 'USED MANDAYS', value: `${usedMandays} md`, sub: `Prj: ${po.usedProjectMandays ?? 0} | Sup: ${po.usedSupportMandays ?? 0}` },
    { label: 'REMAINING (OWED)', value: `${remainingMandays} md`, sub: remainingMandays < 0 ? 'Exceeded quota' : 'Available balance' },
    { label: 'UTILIZATION', value: `${po.totalMandays > 0 ? ((usedMandays / po.totalMandays) * 100).toFixed(1) : '0.0'}%`, sub: `${po.poProjects?.length || 0} Project(s)` },
  ];

  kpis.forEach((kpi, idx) => {
    const x = PAGE_MARGIN_X + idx * (kpiBoxWidth + 3);
    doc.setFillColor(...SURFACE_LOW_RGB);
    doc.setDrawColor(...BORDER_RGB);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, cursorY, kpiBoxWidth, 19, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...MUTED_TEXT_RGB);
    doc.text(kpi.label, x + 3, cursorY + 5);

    doc.setFontSize(11);
    doc.setTextColor(...SLATE_TEXT_RGB);
    doc.text(kpi.value, x + 3, cursorY + 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...MUTED_TEXT_RGB);
    doc.text(kpi.sub, x + 3, cursorY + 16.5);
  });

  cursorY += 26;

  // Assigned Projects Table
  cursorY = drawSectionTitle(doc, `3. Assigned Projects (${po.poProjects?.length || 0})`, cursorY);

  const poProjects = po.poProjects ?? [];
  const projectRows = poProjects.length > 0
    ? poProjects.map((item, idx) => {
        const allocated = Number(item.allocatedMandays || 0);
        const used = Number(item.actualMandays || 0);
        const diff = allocated - used;
        return [
          String(idx + 1),
          item.project?.project?.name || `Project #${item.projectId}`,
          `${allocated} md`,
          `${used} md`,
          `${diff} md`,
          `${item.progressPct ?? 0}%`,
          item.remarks || '-',
        ];
      })
    : [['-', 'No projects assigned to this Purchase Order.', '-', '-', '-', '-', '-']];

  const totalAllocated = poProjects.reduce((sum, item) => sum + Number(item.allocatedMandays || 0), 0);
  const totalUsedPrj = poProjects.reduce((sum, item) => sum + Number(item.actualMandays || 0), 0);
  const totalDiffPrj = totalAllocated - totalUsedPrj;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: PAGE_MARGIN_X, right: PAGE_MARGIN_X },
    tableWidth: PRINTABLE_WIDTH,
    head: [['No', 'Project Name', 'Allocated', 'Used', 'Remaining', 'Progress', 'Remarks']],
    body: projectRows,
    foot: poProjects.length > 0
      ? [['', 'Total', `${totalAllocated} md`, `${totalUsedPrj} md`, `${totalDiffPrj} md`, '', '']]
      : undefined,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2.2,
      textColor: SLATE_TEXT_RGB,
      lineColor: BORDER_RGB,
      lineWidth: 0.2,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: PRIMARY_RGB,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    footStyles: {
      fillColor: SURFACE_LOW_RGB,
      textColor: SLATE_TEXT_RGB,
      fontStyle: 'bold',
      fontSize: 8,
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 62 },
      2: { cellWidth: 20, halign: 'right' },
      3: { cellWidth: 18, halign: 'right' },
      4: { cellWidth: 20, halign: 'right' },
      5: { cellWidth: 18, halign: 'center' },
      6: { cellWidth: 34 },
    },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Support Tickets Table (if present)
  const supportTickets = po.supportTickets ?? [];
  if (supportTickets.length > 0) {
    if (cursorY > 240) {
      doc.addPage('a4', 'portrait');
      cursorY = 18;
    }

    cursorY = drawSectionTitle(doc, `4. Linked Support Tickets (${supportTickets.length})`, cursorY);

    autoTable(doc, {
      startY: cursorY,
      margin: { left: PAGE_MARGIN_X, right: PAGE_MARGIN_X },
      tableWidth: PRINTABLE_WIDTH,
      head: [['No', 'Ticket Code', 'Application', 'Issue Title', 'Status', 'Mandays']],
      body: supportTickets.map((t, idx) => [
        String(idx + 1),
        t.ticketCode,
        t.applicationName || '-',
        t.issueTitle,
        t.status,
        `${t.mandaysSpent} md`,
      ]),
      theme: 'grid',
      styles: {
        fontSize: 8,
        cellPadding: 2.2,
        textColor: SLATE_TEXT_RGB,
        lineColor: BORDER_RGB,
        lineWidth: 0.2,
        overflow: 'linebreak',
      },
      headStyles: {
        fillColor: PRIMARY_RGB,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 28 },
        2: { cellWidth: 34 },
        3: { cellWidth: 62 },
        4: { cellWidth: 24, halign: 'center' },
        5: { cellWidth: 24, halign: 'right' },
      },
    });
  }
}

function drawProjectTimelinePage(
  doc: jsPDF,
  po: PurchaseOrder,
  attachment: ProjectTimelineAttachment,
  attachmentNumber: number
): void {
  doc.addPage('a4', 'portrait');

  // Attachment Header Banner
  doc.setFillColor(...SURFACE_LOW_RGB);
  doc.setDrawColor(...BORDER_RGB);
  doc.setLineWidth(0.3);
  doc.rect(0, 0, 210, 24, 'F');
  doc.line(0, 24, 210, 24);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...PRIMARY_RGB);
  doc.text(`ATTACHMENT ${attachmentNumber} — PROJECT TIMELINE`, PAGE_MARGIN_X, 9);

  doc.setFontSize(12);
  doc.setTextColor(...SLATE_TEXT_RGB);
  doc.text(attachment.projectName, PAGE_MARGIN_X, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED_TEXT_RGB);
  doc.text(`PO: ${po.poNumber}`, PAGE_MARGIN_X + PRINTABLE_WIDTH, 9, { align: 'right' });

  const { actualStart, actualEnd } = calculateProjectSchedule(attachment.activities);
  const scheduleSummary = formatScheduleRange(actualStart, actualEnd);

  // Compact Project Info Bar
  autoTable(doc, {
    startY: 29,
    margin: { left: PAGE_MARGIN_X, right: PAGE_MARGIN_X },
    tableWidth: PRINTABLE_WIDTH,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2,
      textColor: SLATE_TEXT_RGB,
      lineColor: BORDER_RGB,
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { cellWidth: 30, fontStyle: 'bold', fillColor: SURFACE_LOW_RGB, textColor: MUTED_TEXT_RGB },
      1: { cellWidth: 61 },
      2: { cellWidth: 30, fontStyle: 'bold', fillColor: SURFACE_LOW_RGB, textColor: MUTED_TEXT_RGB },
      3: { cellWidth: 61 },
    },
    body: [
      ['Actual Schedule', scheduleSummary, 'Progress', `${attachment.progressPct}%`],
      ['Allocated (Plan)', `${attachment.allocatedMandays} md`, 'Actual Mandays', `${attachment.actualMandays} md`],
    ],
  });

  const tableStartY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  const orderedRows = buildOrderedActivityRows(attachment.activities);

  const bodyRows = orderedRows.length > 0
    ? orderedRows.map((row) => [
        row.numberLabel,
        row.activityName,
        `${row.mandays} md`,
        row.scheduleLabel,
      ])
    : [['-', 'No timeline activities recorded for this project.', '0 md', '-']];

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: PAGE_MARGIN_X, right: PAGE_MARGIN_X, bottom: 18 },
    tableWidth: PRINTABLE_WIDTH,
    head: [['No', 'Task / Activity', 'Mandays', 'Actual Schedule (Start - End)']],
    body: bodyRows,
    foot: orderedRows.length > 0
      ? [['', 'Total Actual Mandays', `${attachment.actualMandays} md`, scheduleSummary]]
      : undefined,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2.3,
      textColor: SLATE_TEXT_RGB,
      lineColor: BORDER_RGB,
      lineWidth: 0.2,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: PRIMARY_RGB,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    footStyles: {
      fillColor: SURFACE_LOW_RGB,
      textColor: SLATE_TEXT_RGB,
      fontStyle: 'bold',
      fontSize: 8,
    },
    // Column widths strictly sum to 182mm (fits 1 A4 Portrait page)
    columnStyles: {
      0: { cellWidth: 14, halign: 'center' },
      1: { cellWidth: 94 },
      2: { cellWidth: 22, halign: 'right' },
      3: { cellWidth: 52, halign: 'center' },
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        const sourceRow = orderedRows[data.row.index];
        if (sourceRow?.isParent) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [247, 248, 255];
        }
      }
    },
  });
}

function addPageFooters(doc: jsPDF, po: PurchaseOrder): void {
  const pageCount = doc.getNumberOfPages();
  const generatedLabel = formatDate(new Date(), 'short');

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER_RGB);
    doc.setLineWidth(0.2);
    doc.line(PAGE_MARGIN_X, 285, PAGE_MARGIN_X + PRINTABLE_WIDTH, 285);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED_TEXT_RGB);
    doc.text(`PO ${po.poNumber} — ${po.poName} (${generatedLabel})`, PAGE_MARGIN_X, 290);
    doc.text(`Page ${i} of ${pageCount}`, PAGE_MARGIN_X + PRINTABLE_WIDTH, 290, { align: 'right' });
  }
}

export function exportPODetailToPdf(
  po: PurchaseOrder,
  attachments: ProjectTimelineAttachment[]
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Page 1: PO Summary
  drawSummaryPage(doc, po);

  // Subsequent Pages: Timeline per Project
  attachments.forEach((attachment, idx) => {
    drawProjectTimelinePage(doc, po, attachment, idx + 1);
  });

  // Page numbers & footer on all pages
  addPageFooters(doc, po);

  const safePoNumber = (po.poNumber || 'PO').replaceAll(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`PO_${safePoNumber}_Summary_Timeline.pdf`);
}
