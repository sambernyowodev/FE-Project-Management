import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
} from 'docx';
import type { ProjectTestCase } from '@/modules/projects/types';

export interface UTExportOptions {
  projectName: string;
  sprintName?: string;
  crqNumber?: string;
  preparedBy?: string;
  miiApprover?: string;
  telkomselApprover?: string;
}

/**
 * Generates an official Telkomsel ODC Unit Testing document (.docx)
 */
export async function generateUTDocxBlob(
  testCases: ProjectTestCase[],
  options: UTExportOptions
): Promise<Blob> {
  const sprint = options.sprintName || 'Moana Sprint 5';
  const crq = options.crqNumber || 'CRQ-ODC-001';
  const miiApprover = options.miiApprover || 'Edy Maradona\nMitra Integrasi Informatika – Technical Consulting Manager';
  const tselApprover = options.telkomselApprover || 'Rochman S Basyari\nTelkomsel – Manager – IT Corporate Services and Audit System';
  const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });

  // Group test cases by scenarioId (UC001, UC002, etc.)
  const ucGroups = new Map<
    string,
    {
      feature: string;
      cases: ProjectTestCase[];
    }
  >();
  testCases.forEach(tc => {
    if (!ucGroups.has(tc.scenarioId)) {
      ucGroups.set(tc.scenarioId, {
        feature: tc.keyFeature,
        cases: [],
      });
    }
    const grp = ucGroups.get(tc.scenarioId)!;
    grp.cases.push(tc);
  });

  const children: (Paragraph | Table)[] = [];

  // =============================================================
  // 1. COVER PAGE
  // =============================================================
  children.push(
    new Paragraph({ text: '', spacing: { before: 2400 } }),
    new Paragraph({
      text: 'Unit Test',
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: sprint, size: 36, bold: true, color: 'CC0000' }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `(${crq})`, size: 24, italics: true, color: '666666' }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 3600 },
    }),
    new Paragraph({
      text: '',
      pageBreakBefore: true,
    })
  );

  // =============================================================
  // 2. DOCUMENT HISTORY & APPROVALS
  // =============================================================
  const thinBorder = {
    top: { style: BorderStyle.SINGLE, size: 1, color: 'CCCCCC' },
    bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CCCCCC' },
    left: { style: BorderStyle.SINGLE, size: 1, color: 'CCCCCC' },
    right: { style: BorderStyle.SINGLE, size: 1, color: 'CCCCCC' },
  };

  children.push(
    new Paragraph({
      text: 'Document History',
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 300 },
    }),
    new Paragraph({
      text: 'Document Location',
      heading: HeadingLevel.HEADING_2,
      spacing: { after: 150 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `This is a snapshot of an on-line document. Paper copies are valid only on the day they are printed. The source of the document will be found in [TSEL] – SRS ${options.projectName || sprint}.`,
          italics: true,
          size: 20,
        }),
      ],
      spacing: { after: 400 },
    }),
    new Paragraph({
      text: 'Revision History',
      heading: HeadingLevel.HEADING_2,
      spacing: { after: 200 },
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Revision', bold: true })] })], borders: thinBorder }),
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Date', bold: true })] })], borders: thinBorder }),
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Summary of Changes', bold: true })] })], borders: thinBorder }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph('V.1')], borders: thinBorder }),
            new TableCell({ children: [new Paragraph(todayStr)], borders: thinBorder }),
            new TableCell({ children: [new Paragraph('Initial Draft of Unit Testing Scenarios')], borders: thinBorder }),
          ],
        }),
      ],
    }),
    new Paragraph({ text: '', spacing: { after: 400 } }),
    new Paragraph({
      text: 'Approvals',
      heading: HeadingLevel.HEADING_2,
      spacing: { after: 200 },
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Name & Title', bold: true })] })], borders: thinBorder }),
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Company', bold: true })] })], borders: thinBorder }),
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Signature / Approval', bold: true })] })], borders: thinBorder }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph(miiApprover)], borders: thinBorder }),
            new TableCell({ children: [new Paragraph('Mitra Integrasi Informatika')], borders: thinBorder }),
            new TableCell({ children: [new Paragraph('[ Approved ]')], borders: thinBorder }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph(tselApprover)], borders: thinBorder }),
            new TableCell({ children: [new Paragraph('PT Telekomunikasi Selular')], borders: thinBorder }),
            new TableCell({ children: [new Paragraph('[ Approved ]')], borders: thinBorder }),
          ],
        }),
      ],
    }),
    new Paragraph({ text: '', pageBreakBefore: true })
  );

  // =============================================================
  // 3. TABLE OF CONTENTS SUMMARY
  // =============================================================
  children.push(
    new Paragraph({
      text: 'Table of Contents',
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 300 },
    }),
    new Paragraph({
      children: [new TextRun({ text: '1  Introduction', bold: true })],
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [new TextRun({ text: '2  Test Scenario', bold: true })],
      spacing: { after: 120 },
    })
  );

  ucGroups.forEach((val, ucId) => {
    children.push(
      new Paragraph({
        children: [
          new TextRun({ text: `   •  ${ucId} - ${val.feature}` }),
        ],
        spacing: { after: 80 },
      })
    );
  });

  children.push(new Paragraph({ text: '', pageBreakBefore: true }));

  // =============================================================
  // 4. SECTION 1: INTRODUCTION
  // =============================================================
  children.push(
    new Paragraph({
      text: '1. Introduction',
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 300 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Unit Testing verifies each use case of ${sprint} against the Software Requirements Specification (SRS). Every test case below lists the steps to be executed, the expected result, and the pass/fail status with the actual result recorded during testing.`,
        }),
      ],
      spacing: { after: 300 },
    }),
    new Paragraph({ text: '', pageBreakBefore: true })
  );

  // =============================================================
  // 5. SECTION 2: TEST SCENARIO
  // =============================================================
  children.push(
    new Paragraph({
      text: '2. Test Scenario',
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 400 },
    })
  );

  // Render each Use Case
  for (const [ucId, group] of ucGroups.entries()) {
    children.push(
      new Paragraph({
        text: `${ucId} ${group.feature}`,
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 400, after: 200 },
      })
    );

    // Render individual test cases under this Use Case
    group.cases.forEach(tc => {
      const isPassed = tc.status === 'Passed';
      const isFailed = tc.status === 'Failed';
      const checkboxSymbol = `${isPassed ? '☒' : '☐'} Passed    ${isFailed ? '☒' : '☐'} Failed`;

      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: tc.testCaseId, bold: true, size: 24, color: 'CC0000' }),
          ],
          spacing: { before: 240, after: 60 },
        }),
        new Paragraph({
          children: [
            new TextRun({ text: tc.scenario, bold: true, size: 21 }),
          ],
          spacing: { after: 160 },
        }),
        new Paragraph({
          children: [new TextRun({ text: 'Description', bold: true, color: '333333' })],
          spacing: { after: 60 },
        }),
        new Paragraph({
          children: [new TextRun({ text: tc.step })],
          spacing: { after: 160 },
        }),
        new Paragraph({
          children: [new TextRun({ text: 'Expected Result', bold: true, color: '333333' })],
          spacing: { after: 60 },
        }),
        new Paragraph({
          children: [new TextRun({ text: tc.expectedResult })],
          spacing: { after: 160 },
        }),
        new Paragraph({
          children: [new TextRun({ text: 'Status', bold: true, color: '333333' })],
          spacing: { after: 60 },
        }),
        new Paragraph({
          children: [new TextRun({ text: checkboxSymbol, bold: true })],
          spacing: { after: 160 },
        }),
        new Paragraph({
          children: [new TextRun({ text: 'Actual Result', bold: true, color: '333333' })],
          spacing: { after: 60 },
        }),
        new Paragraph({
          children: [new TextRun({ text: tc.actualResult || '(Recorded during execution)' })],
          spacing: { after: 360 },
        })
      );
    });
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 },
          },
        },
        children,
      },
    ],
  });

  return await Packer.toBlob(doc);
}

/**
 * Triggers a browser file download of the generated UT Word document
 */
export async function downloadUTDocx(
  testCases: ProjectTestCase[],
  options: UTExportOptions
) {
  const blob = await generateUTDocxBlob(testCases, options);
  const link = document.createElement('a');
  const safeSprint = (options.sprintName || 'UT').replace(/[/\\?%*:|"<>]/g, '_');
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  link.href = URL.createObjectURL(blob);
  link.download = `[TSEL] - Unit Testing ${safeSprint} ODC ${dateStr}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}
