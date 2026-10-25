import XLSX from 'xlsx-js-style';
import type { ProjectTestCase } from '@/modules/projects/types';

export interface SITExportOptions {
  projectName: string;
  sprintName?: string;
  crqNumber?: string;
  preparedBy?: string;
  miiApprover?: string;
  telkomselApprover?: string;
}

/**
 * Generates an official Telkomsel ODC SIT Excel workbook (.xlsx)
 * with Cover, Summary, Test Cases, and Sheet2 mapping sheets.
 */
export function generateSITExcelWorkbook(
  testCases: ProjectTestCase[],
  options: SITExportOptions
): Uint8Array {
  const sprint = options.sprintName || 'Moana Sprint 5';
  const crq = options.crqNumber || 'CRQ-ODC-001';
  const preparedBy = options.preparedBy || 'Mitra Integrasi Informatika Team';
  const miiApprover = options.miiApprover || 'Edy Maradona (Technical Consulting Manager)';
  const tselApprover = options.telkomselApprover || 'Rochman S Basyari (Manager IT Corporate Services & Audit System)';
  const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  const wb = XLSX.utils.book_new();

  // -------------------------------------------------------------
  // 1. SHEET: Cover
  // -------------------------------------------------------------
  const coverData: (string | number)[][] = [
    ['Test Document', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['Test Scenario & Test Case SIT', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    [sprint, '', '', '', '', '', '', ''],
    ['', '', crq, '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['DOCUMENT RELEASE / HISTORY', '', '', '', '', '', '', ''],
    ['Date', 'Version', 'Author', 'Comments', '', '', '', ''],
    [todayStr, '1.0', preparedBy, 'Initial Draft of SIT Test Cases', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['DOCUMENT APPROVALS', '', '', '', '', '', '', ''],
    ['Role', 'Name', 'Title', 'Sign Off Status', '', '', '', ''],
    ['Prepared By', preparedBy, 'Project Manager / QA', 'Submitted', '', '', '', ''],
    ['Approved By (Partner)', miiApprover, 'Technical Consulting Manager', 'Pending', '', '', '', ''],
    ['Approved By (Telkomsel)', tselApprover, 'Manager IT Corporate Services', 'Pending', '', '', '', ''],
  ];

  const wsCover = XLSX.utils.aoa_to_sheet(coverData);
  wsCover['!cols'] = [
    { wch: 25 },
    { wch: 30 },
    { wch: 35 },
    { wch: 30 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
  ];

  // -------------------------------------------------------------
  // 2. SHEET: Summary
  // -------------------------------------------------------------
  const totalCases = testCases.length;
  const passedCases = testCases.filter(t => t.status === 'Passed').length;
  const failedCases = testCases.filter(t => t.status === 'Failed').length;
  const untestedCases = totalCases - passedCases - failedCases;
  const passRate = totalCases > 0 ? `${((passedCases / totalCases) * 100).toFixed(1)}%` : '0%';

  const summaryData: (string | number)[][] = [
    [`${sprint} 1.0 | SIT | Daily Status`, '', '', '', todayStr],
    ['', '', '', '', ''],
    ['Execution Summary Metrics', '', '', '', ''],
    ['Total Test Cases', totalCases],
    ['Passed', passedCases],
    ['Failed', failedCases],
    ['Untested / Open', untestedCases],
    ['Pass Percentage', passRate],
    ['', '', '', '', ''],
    ['Summary per Use Case Scenario', 'Positive Cases', 'Negative Cases', 'Total', 'Status'],
  ];

  // Group by Scenario ID
  const groupedScenarios = new Map<string, { name: string; pos: number; neg: number }>();
  testCases.forEach(tc => {
    if (!groupedScenarios.has(tc.scenarioId)) {
      groupedScenarios.set(tc.scenarioId, { name: tc.keyFeature, pos: 0, neg: 0 });
    }
    const item = groupedScenarios.get(tc.scenarioId)!;
    if (tc.testType === 'Positive') item.pos++;
    else item.neg++;
  });

  groupedScenarios.forEach((val, ucId) => {
    summaryData.push([
      `${ucId} - ${val.name}`,
      val.pos,
      val.neg,
      val.pos + val.neg,
      val.pos > 0 ? 'Ready for Execution' : 'Draft',
    ]);
  });

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
  wsSummary['!cols'] = [
    { wch: 45 },
    { wch: 18 },
    { wch: 18 },
    { wch: 15 },
    { wch: 25 },
  ];

  // -------------------------------------------------------------
  // 3. SHEET: Test Cases (Main Tabular Grid with Telkomsel Red Header)
  // -------------------------------------------------------------
  const headerCols = [
    'Scenario ID',
    'Test Case ID',
    'Key Feature in TRA/ SRS',
    'Scenario',
    'Test type',
    'Role',
    'Precondition',
    'Step',
    'Expected Result',
    'Actual Result',
    'Status Test Case',
    'Plan Execution Time',
    'Actual Execution Time',
  ];

  const testCasesRows: (string | number | undefined)[][] = [headerCols];

  testCases.forEach(tc => {
    testCasesRows.push([
      tc.scenarioId,
      tc.testCaseId,
      tc.keyFeature,
      tc.scenario,
      tc.testType,
      tc.role || 'All Roles',
      tc.precondition || '-',
      tc.step,
      tc.expectedResult,
      tc.actualResult || '',
      tc.status === 'Untested' ? '' : tc.status,
      tc.planExecutionTime || '',
      tc.actualExecutionTime || '',
    ]);
  });

  const wsTestCases = XLSX.utils.aoa_to_sheet(testCasesRows);

  // Column widths
  wsTestCases['!cols'] = [
    { wch: 14 }, // Scenario ID
    { wch: 14 }, // Test Case ID
    { wch: 32 }, // Key Feature
    { wch: 42 }, // Scenario
    { wch: 12 }, // Test type
    { wch: 24 }, // Role
    { wch: 35 }, // Precondition
    { wch: 55 }, // Step
    { wch: 55 }, // Expected Result
    { wch: 35 }, // Actual Result
    { wch: 16 }, // Status Test Case
    { wch: 18 }, // Plan Execution Time
    { wch: 18 }, // Actual Execution Time
  ];

  // Apply styling to header row (Row 0)
  const headerStyle = {
    font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 11 },
    fill: { fgColor: { rgb: 'CC0000' } }, // Telkomsel Red
    alignment: { vertical: 'center', horizontal: 'center', wrapText: true },
    border: {
      top: { style: 'thin', color: { rgb: 'CCCCCC' } },
      bottom: { style: 'medium', color: { rgb: '888888' } },
      left: { style: 'thin', color: { rgb: 'CCCCCC' } },
      right: { style: 'thin', color: { rgb: 'CCCCCC' } },
    },
  };

  const cellBorder = {
    top: { style: 'thin', color: { rgb: 'E5E7EB' } },
    bottom: { style: 'thin', color: { rgb: 'E5E7EB' } },
    left: { style: 'thin', color: { rgb: 'E5E7EB' } },
    right: { style: 'thin', color: { rgb: 'E5E7EB' } },
  };

  // Style cells
  for (let c = 0; c < headerCols.length; c++) {
    const colLetter = XLSX.utils.encode_col(c);
    const cellRef = `${colLetter}1`;
    if (wsTestCases[cellRef]) {
      wsTestCases[cellRef].s = headerStyle;
    }
  }

  // Data row styling
  for (let r = 1; r < testCasesRows.length; r++) {
    for (let c = 0; c < headerCols.length; c++) {
      const cellRef = `${XLSX.utils.encode_col(c)}${r + 1}`;
      if (wsTestCases[cellRef]) {
        wsTestCases[cellRef].s = {
          font: { name: 'Calibri', sz: 10 },
          alignment: {
            vertical: 'top',
            horizontal: c === 0 || c === 1 || c === 4 || c === 10 ? 'center' : 'left',
            wrapText: c === 7 || c === 8 || c === 9,
          },
          border: cellBorder,
        };
      }
    }
  }

  // -------------------------------------------------------------
  // 4. SHEET: Sheet2 (Mapping UC ID and Feature Name)
  // -------------------------------------------------------------
  const sheet2Data: string[][] = [];
  groupedScenarios.forEach((val, ucId) => {
    sheet2Data.push([ucId, val.name]);
  });
  const wsSheet2 = XLSX.utils.aoa_to_sheet(sheet2Data);
  wsSheet2['!cols'] = [{ wch: 15 }, { wch: 45 }];

  // Append sheets
  XLSX.utils.book_append_sheet(wb, wsCover, 'Cover');
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');
  XLSX.utils.book_append_sheet(wb, wsTestCases, 'Test Cases');
  XLSX.utils.book_append_sheet(wb, wsSheet2, 'Sheet2');

  // Export to Uint8Array
  const outBuf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Uint8Array(outBuf);
}

/**
 * Triggers a browser file download of the generated SIT Excel
 */
export function downloadSITExcel(
  testCases: ProjectTestCase[],
  options: SITExportOptions
) {
  const bytes = generateSITExcelWorkbook(testCases, options);
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const link = document.createElement('a');
  const safeSprint = (options.sprintName || 'SIT').replace(/[/\\?%*:|"<>]/g, '_');
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  link.href = URL.createObjectURL(blob);
  link.download = `[TSEL] - SIT ${safeSprint} ODC ${dateStr}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}
