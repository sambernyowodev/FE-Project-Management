import JSZip from 'jszip';
import type { CreateProjectTestCasePayload } from '@/modules/projects/types';

export interface ScreenField {
  name: string;
  type: string;
  mandatory: boolean;
  description?: string;
}

export interface ParsedUseCase {
  id: string; // e.g. "UC001"
  name: string; // e.g. "Login"
  actor: string;
  description: string;
  precondition: string;
  postCondition: string;
  mainFlows: Array<{ step: number; actor: string; action: string }>;
  alternateFlows: string[];
  businessRules: string[];
  fields: ScreenField[];
  testCases: CreateProjectTestCasePayload[];
}

export interface ParsedSRSResult {
  projectName: string;
  sprintName: string;
  crqNumber: string;
  version: string;
  date: string;
  author: string;
  useCases: ParsedUseCase[];
  allTestCases: CreateProjectTestCasePayload[];
}

/**
 * Extracts raw XML and parses Use Cases & Test Cases from a .docx file using JSZip
 * (Lightweight version without image extraction for high performance and clean test cases)
 */
export async function parseSRSDocx(
  fileOrBuffer: File | Blob | ArrayBuffer | Uint8Array,
  projectId = '',
  customSprintName = '',
  customCrq = ''
): Promise<ParsedSRSResult> {
  const zip = await JSZip.loadAsync(fileOrBuffer);
  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error('File tidak valid: word/document.xml tidak ditemukan di dalam arsip docx.');
  }

  const docXml = await docXmlFile.async('text');

  // Parse paragraphs sequentially
  const pRegex = /<w:p(?:\s+[^>]*)?>([\s\S]*?)<\/w:p>/g;
  let pMatch;
  const rawParagraphs: Array<{ text: string }> = [];

  while ((pMatch = pRegex.exec(docXml)) !== null) {
    const pXml = pMatch[1];
    
    // Extract text
    const tRegex = /<w:t(?:\s+[^>]*)?>([^<]*)<\/w:t>/g;
    let tMatch;
    let text = '';
    while ((tMatch = tRegex.exec(pXml)) !== null) {
      text += tMatch[1];
    }

    rawParagraphs.push({ text: text.trim() });
  }

  // Detect project metadata from cover / header paragraphs
  let projectName = 'CSA ODC';
  let sprintName = customSprintName || '';
  let crqNumber = customCrq || '';
  let version = '1.0';
  const date = new Date().toISOString().slice(0, 10);
  const author = 'PM Team';

  // Search first 150 paragraphs for document titles, sprint name, and CRQ number
  for (let i = 0; i < Math.min(150, rawParagraphs.length); i++) {
    const t = rawParagraphs[i].text;
    if (t.includes('Software Requirements Specification') || t.includes('SRS')) {
      if (t.length > 5 && t.length < 80) projectName = t;
    }
    if (t.startsWith('Version') && t.length < 20) {
      version = t.replace('Version', '').trim();
    }
    // Match sprint names like "Moana Sprint 5", "Sprint 2", "Sprint 1", "CSA Sprint 3"
    if (!sprintName) {
      const sprintMatch = t.match(/((?:[A-Za-z0-9_-]+\s+)?Sprint\s*\d+)/i);
      if (sprintMatch) {
        sprintName = sprintMatch[1].trim();
      }
    }
    // Match CRQ patterns like "CRQ-ODC-001", "CRQ-12345", "CRQ_ODC_01"
    if (!crqNumber) {
      const crqMatch = t.match(/CRQ[-_A-Za-z0-9]+/i);
      if (crqMatch) {
        crqNumber = crqMatch[0].trim();
      }
    }
  }

  // Fallbacks if not detected in document and no custom passed
  if (!sprintName) sprintName = customSprintName || 'Sprint 1';
  if (!crqNumber) crqNumber = customCrq || 'CRQ-ODC-001';

  // Locate Use Case specification sections
  // Each UC starts around heading "UCxxx <Name>" in section 3 of the document
  const ucHeadingIndices: Array<{ index: number; id: string; name: string }> = [];

  rawParagraphs.forEach((p, idx) => {
    // Matches "UC001 Login", "UC002 Logout", etc.
    const m = p.text.match(/^(UC\d{3})\s+([A-Za-z0-9\s/&_-]+)$/);
    if (m && idx > 200) {
      // Avoid table of contents (idx > 200 is safely past TOC)
      ucHeadingIndices.push({
        index: idx,
        id: m[1],
        name: m[2].trim(),
      });
    }
  });

  // Fallback: If strict regex didn't catch, check Use Case ID tables
  if (ucHeadingIndices.length === 0) {
    rawParagraphs.forEach((p, idx) => {
      if (p.text === 'Use Case ID' && idx + 1 < rawParagraphs.length) {
        const next = rawParagraphs[idx + 1].text;
        const m = next.match(/^UC\d{3}$/);
        if (m) {
          ucHeadingIndices.push({
            index: Math.max(0, idx - 10),
            id: m[0],
            name: rawParagraphs[idx + 3]?.text || m[0],
          });
        }
      }
    });
  }

  const useCases: ParsedUseCase[] = [];
  const allTestCases: CreateProjectTestCasePayload[] = [];
  let globalTcCounter = 1;

  for (let u = 0; u < ucHeadingIndices.length; u++) {
    const current = ucHeadingIndices[u];
    const nextIndex = u + 1 < ucHeadingIndices.length ? ucHeadingIndices[u + 1].index : rawParagraphs.length;
    const slice = rawParagraphs.slice(current.index, nextIndex);

    let ucName = current.name;
    let actor = 'Administrator, Operation Admin';
    let description = '';
    let precondition = 'User has a registered account with an active role';
    let postCondition = 'Home Page is displayed with menus according to role access';
    const mainFlows: Array<{ step: number; actor: string; action: string }> = [];
    const alternateFlows: string[] = [];
    const businessRules: string[] = [];
    const fields: ScreenField[] = [];

    // Parse items within this Use Case section
    for (let i = 0; i < slice.length; i++) {
      const line = slice[i].text;

      // Use Case Name
      if (line === 'Use Case Name' && i + 1 < slice.length) {
        ucName = slice[i + 1].text;
      }
      // Actor
      if (line === 'Actor' && i + 1 < slice.length) {
        actor = slice[i + 1].text;
      }
      // Description
      if (line === 'Description' && i + 1 < slice.length) {
        description = slice[i + 1].text;
      }
      // Precondition
      if (line === 'Precondition' && i + 1 < slice.length) {
        precondition = slice[i + 1].text;
      }
      // Post-Condition
      if (line === 'Post-Condition' && i + 1 < slice.length) {
        postCondition = slice[i + 1].text;
      }

      // Alternate Flows
      if (line === 'Alternate Flows' || line.startsWith('Alternate Flows')) {
        for (let a = i + 1; a < Math.min(i + 8, slice.length); a++) {
          const altLine = slice[a].text;
          if (/^\d+\.\s+/.test(altLine)) {
            alternateFlows.push(altLine);
          } else if (altLine === 'Business Rules' || altLine.startsWith('BR-')) {
            break;
          }
        }
      }

      // Business Rules
      if (/^BR-UC\d{3}-\d+/i.test(line)) {
        businessRules.push(line);
      }

      // Mandatory fields from Screen Table Definition
      if (line === 'Yes' && i >= 2) {
        const fieldName = slice[i - 2]?.text;
        const fieldType = slice[i - 1]?.text;
        if (fieldName && fieldName !== 'Type' && fieldName !== 'Field Name' && fieldName.length < 50) {
          if (!fields.some(f => f.name === fieldName)) {
            fields.push({
              name: fieldName,
              type: fieldType || 'Text',
              mandatory: true,
            });
          }
        }
      }

      // Main flows (Step, Actor, Action)
      if (line === 'Main flows') {
        let stepNum = 1;
        for (let m = i + 1; m < Math.min(i + 25, slice.length); m++) {
          const t = slice[m].text;
          if (t === String(stepNum)) {
            const stepActor = slice[m + 1]?.text || 'User';
            const stepAction = slice[m + 2]?.text || '';
            if (stepAction && stepAction !== 'Step' && stepAction !== 'Alternate Flows') {
              mainFlows.push({ step: stepNum, actor: stepActor, action: stepAction });
              stepNum++;
            }
          } else if (t === 'Alternate Flows' || t.startsWith('Alternate Flows')) {
            break;
          }
        }
      }
    }

    // Default main flows if empty
    if (mainFlows.length === 0) {
      mainFlows.push(
        { step: 1, actor: 'User', action: `Open application and navigate to ${ucName} menu` },
        { step: 2, actor: 'System', action: `Display ${ucName} interface` },
        { step: 3, actor: 'User', action: `Perform ${ucName} action` },
        { step: 4, actor: 'System', action: postCondition || 'Action completed successfully' }
      );
    }

    // -------------------------------------------------------------
    // GENERATE TEST CASES FOR THIS USE CASE (NO IMAGES)
    // -------------------------------------------------------------
    const ucTestCases: CreateProjectTestCasePayload[] = [];

    // 1. Positive Test Case (Happy Path from Main Flows)
    const positiveTcId = `TC${String(globalTcCounter++).padStart(3, '0')}`;
    const positiveSteps = mainFlows
      .map(f => `${f.step}. ${f.actor}: ${f.action}`)
      .join('\r\n');

    const positiveTc: CreateProjectTestCasePayload = {
      projectId,
      sprintName,
      crqNumber,
      scenarioId: current.id,
      testCaseId: positiveTcId,
      keyFeature: `${ucName} by ${actor.split('.')[0].replace('Full access:', '').trim() || 'User'}`,
      scenario: `User can perform ${ucName} successfully with valid credentials / input`,
      testType: 'Positive',
      role: actor.replace('Full access:', '').replace('View only:', '').trim(),
      precondition,
      step: positiveSteps,
      expectedResult: postCondition || 'System validates request and executes successfully',
      status: 'Untested',
      sortOrder: globalTcCounter,
    };
    ucTestCases.push(positiveTc);
    allTestCases.push(positiveTc);

    // 2. Negative Test Cases from Alternate Flows
    alternateFlows.forEach(alt => {
      const negTcId = `TC${String(globalTcCounter++).padStart(3, '0')}`;
      const [titlePart, outcomePart] = alt.includes(':') ? alt.split(':') : [alt, 'System displays error message'];
      const cleanTitle = titlePart.replace(/^\d+\.\s*/, '').trim();

      const negTc: CreateProjectTestCasePayload = {
        projectId,
        sprintName,
        crqNumber,
        scenarioId: current.id,
        testCaseId: negTcId,
        keyFeature: `${ucName} by ${actor.split('.')[0].replace('Full access:', '').trim() || 'User'}`,
        scenario: `User can't perform ${ucName} - ${cleanTitle}`,
        testType: 'Negative',
        role: actor.replace('Full access:', '').replace('View only:', '').trim(),
        precondition,
        step: `1. Open ${ucName} interface\r\n2. Trigger condition: ${cleanTitle}\r\n3. Submit request`,
        expectedResult: outcomePart ? outcomePart.trim() : 'System displays error message and denies request',
        status: 'Untested',
        sortOrder: globalTcCounter,
      };
      ucTestCases.push(negTc);
      allTestCases.push(negTc);
    });

    // 3. Negative Test Cases from Mandatory Fields
    fields.forEach(field => {
      const fieldTcId = `TC${String(globalTcCounter++).padStart(3, '0')}`;
      const fieldTc: CreateProjectTestCasePayload = {
        projectId,
        sprintName,
        crqNumber,
        scenarioId: current.id,
        testCaseId: fieldTcId,
        keyFeature: `${ucName} by ${actor.split('.')[0].replace('Full access:', '').trim() || 'User'}`,
        scenario: `User can't submit with empty mandatory field ${field.name}`,
        testType: 'Negative',
        role: actor.replace('Full access:', '').replace('View only:', '').trim(),
        precondition,
        step: `1. Open ${ucName} interface\r\n2. Leave mandatory field "${field.name}" empty\r\n3. Click Submit / Proceed`,
        expectedResult: `System validates that "${field.name}" is mandatory and displays field validation warning`,
        status: 'Untested',
        sortOrder: globalTcCounter,
      };
      ucTestCases.push(fieldTc);
      allTestCases.push(fieldTc);
    });

    useCases.push({
      id: current.id,
      name: ucName,
      actor,
      description,
      precondition,
      postCondition,
      mainFlows,
      alternateFlows,
      businessRules,
      fields,
      testCases: ucTestCases,
    });
  }

  return {
    projectName,
    sprintName,
    crqNumber,
    version,
    date,
    author,
    useCases,
    allTestCases,
  };
}
