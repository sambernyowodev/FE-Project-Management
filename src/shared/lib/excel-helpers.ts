import XLSX from 'xlsx-js-style';
import {
  startOfWeek,
  endOfWeek,
  addDays,
  isAfter
} from 'date-fns';
import { formatDate, parseLocalDate } from '@/shared/lib/formatter';
import {
  calculateProjectProgress,
  calculateProjectSchedule,
  calculateWorkingMandays,
  calculateCalendarDays,
  createHolidayMap,
  getScheduleVariance
} from '@/shared/lib/project-calculations';
import type { ProjectActivity, ProjectMember, Project } from '@/modules/projects/types';
import type { Holiday } from '@/modules/master/holidays/types';

export interface ParsedExcelRow {
  rowIndex: number;
  activityName: string;
  parentName?: string;
  phase?: string;
  feature?: string;
  subFeature?: string;
  details?: string;
  startDate?: string;
  endDate?: string;
  actualStartDate?: string;
  actualEndDate?: string;
  durationDays?: number;
  mandays?: number;
  assignedToName?: string;
  progressPct?: number;
  isMilestone?: boolean;
  sortOrder?: number;
  // Metadata status
  isDuplicate?: boolean;
  existingActivityId?: string;
  errors?: string[];
}

export function generateTimelineExcelTemplate(
  project: Project,
  activities: ProjectActivity[],
  members: ProjectMember[]
) {
  const workbook = XLSX.utils.book_new();

  // 1. Map Activities to Rows
  // Flatten activities so children come under parents
  const rootActivities = activities
    .filter(a => !a.parentId)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  const sortedActivities: ProjectActivity[] = [];
  rootActivities.forEach(parent => {
    sortedActivities.push(parent);
    const children = activities
      .filter(a => a.parentId === parent.id)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    sortedActivities.push(...children);
  });

  // Handle any remaining / orphaned activities
  activities.forEach(a => {
    if (!sortedActivities.find(sa => sa.id === a.id)) {
      sortedActivities.push(a);
    }
  });

  const memberMap = new Map<string, string>();
  members.forEach(m => {
    const name = m.user?.fullName || m.user?.email || `Member-${m.memberId}`;
    if (m.memberId) memberMap.set(m.memberId, name);
    if (m.user?.id) memberMap.set(m.user.id, name);
  });

  const parentMap = new Map<string, string>();
  activities.forEach(a => parentMap.set(a.id, a.activityName));

  const timelineRows = sortedActivities.map((act, index) => {
    const hasChildren = activities.some(a => a.parentId === act.id);
    return {
      'No': index + 1,
      'Activity Name': act.activityName,
      'Parent Activity': act.parentId ? parentMap.get(act.parentId) || '' : '',
      'Phase': act.phase || 'DEVELOPMENT',
      'Feature': act.feature || '',
      'Sub Feature': act.subFeature || '',
      'Details': act.details || '',
      'Start Date (YYYY-MM-DD)': act.startDate ? act.startDate.split('T')[0] : '',
      'End Date (YYYY-MM-DD)': act.endDate ? act.endDate.split('T')[0] : '',
      'Actual Start Date (YYYY-MM-DD)': act.actualStart ? act.actualStart.split('T')[0] : (act.startDate ? act.startDate.split('T')[0] : ''),
      'Actual End Date (YYYY-MM-DD)': act.actualEnd ? act.actualEnd.split('T')[0] : (act.endDate ? act.endDate.split('T')[0] : ''),
      'Duration Days': act.durationDays !== undefined ? act.durationDays : '',
      'Mandays': act.mandays !== undefined ? act.mandays : '',
      'Assigned Resource': hasChildren ? '' : (act.assignedToId ? memberMap.get(act.assignedToId) || '' : ''),
      'Progress (%)': act.progressPct !== undefined ? act.progressPct : 0,
      'Is Milestone (YES/NO)': hasChildren ? 'NO' : (act.isMilestone ? 'YES' : 'NO'),
      'Sort Order': act.sortOrder !== undefined ? act.sortOrder : index + 1
    };
  });

  // Fallback sample data using HCM-2026-011 if timelineRows is empty
  const defaultTimelineData = timelineRows.length > 0 ? timelineRows : [
    { 'No': 1, 'Activity Name': 'Requirement & Scope Freeze', 'Parent Activity': '', 'Phase': 'REQUIREMENT', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-18', 'End Date (YYYY-MM-DD)': '2026-05-18', 'Duration Days': 1, 'Mandays': 1, 'Assigned Resource': '', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 1 },
    { 'No': 2, 'Activity Name': 'Requirement Freeze', 'Parent Activity': 'Requirement & Scope Freeze', 'Phase': 'REQUIREMENT', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-18', 'End Date (YYYY-MM-DD)': '2026-05-18', 'Duration Days': 1, 'Mandays': 1, 'Assigned Resource': 'Sayyid', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 2 },
    { 'No': 3, 'Activity Name': 'Kick Off', 'Parent Activity': '', 'Phase': 'REQUIREMENT', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-18', 'End Date (YYYY-MM-DD)': '2026-05-18', 'Duration Days': 1, 'Mandays': 1, 'Assigned Resource': 'Sayyid', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 3 },
    { 'No': 4, 'Activity Name': 'FCAB', 'Parent Activity': '', 'Phase': 'FCAB', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-18', 'End Date (YYYY-MM-DD)': '2026-05-20', 'Duration Days': 3, 'Mandays': 3, 'Assigned Resource': '', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 4 },
    { 'No': 5, 'Activity Name': 'Submit FCAB', 'Parent Activity': 'FCAB', 'Phase': 'FCAB', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-18', 'End Date (YYYY-MM-DD)': '2026-05-19', 'Duration Days': 2, 'Mandays': 2, 'Assigned Resource': 'Sayyid', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 5 },
    { 'No': 6, 'Activity Name': 'Approval FCAB', 'Parent Activity': 'FCAB', 'Phase': 'FCAB', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-20', 'End Date (YYYY-MM-DD)': '2026-05-20', 'Duration Days': 1, 'Mandays': 1, 'Assigned Resource': 'Sayyid', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 6 },
    { 'No': 7, 'Activity Name': 'Design', 'Parent Activity': '', 'Phase': 'DESIGN', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-18', 'End Date (YYYY-MM-DD)': '2026-05-20', 'Duration Days': 3, 'Mandays': 3, 'Assigned Resource': '', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 7 },
    { 'No': 8, 'Activity Name': 'Pekerjaan UI / UX', 'Parent Activity': 'Design', 'Phase': 'DESIGN', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-18', 'End Date (YYYY-MM-DD)': '2026-05-19', 'Duration Days': 2, 'Mandays': 2, 'Assigned Resource': 'Sayyid', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 8 },
    { 'No': 9, 'Activity Name': 'Pekerjaan Tech Architecture & ERD', 'Parent Activity': 'Design', 'Phase': 'DESIGN', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-19', 'End Date (YYYY-MM-DD)': '2026-05-20', 'Duration Days': 2, 'Mandays': 2, 'Assigned Resource': 'Sayyid', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 9 },
    { 'No': 10, 'Activity Name': 'Development', 'Parent Activity': '', 'Phase': 'DEVELOPMENT', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-21', 'End Date (YYYY-MM-DD)': '2026-05-26', 'Duration Days': 6, 'Mandays': 6, 'Assigned Resource': '', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 10 },
    { 'No': 11, 'Activity Name': 'Pengembangan Dashboard Job Person Matching', 'Parent Activity': 'Development', 'Phase': 'DEVELOPMENT', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-21', 'End Date (YYYY-MM-DD)': '2026-05-22', 'Duration Days': 2, 'Mandays': 2, 'Assigned Resource': 'Jansen', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 11 },
    { 'No': 12, 'Activity Name': 'Memunculkan Hasil PA - 4 semester Terakhir', 'Parent Activity': 'Development', 'Phase': 'DEVELOPMENT', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-20', 'End Date (YYYY-MM-DD)': '2026-05-20', 'Duration Days': 1, 'Mandays': 1, 'Assigned Resource': 'Dean', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 12 },
    { 'No': 13, 'Activity Name': 'Memunculkan Hasil PA - 4 semester Terakhir', 'Parent Activity': 'Development', 'Phase': 'DEVELOPMENT', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-22', 'End Date (YYYY-MM-DD)': '2026-05-22', 'Duration Days': 1, 'Mandays': 1, 'Assigned Resource': 'Jansen', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 13 },
    { 'No': 14, 'Activity Name': 'Menambahkan Kolom Gender', 'Parent Activity': 'Development', 'Phase': 'DEVELOPMENT', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-21', 'End Date (YYYY-MM-DD)': '2026-05-22', 'Duration Days': 2, 'Mandays': 2, 'Assigned Resource': 'Dean', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 14 },
    { 'No': 15, 'Activity Name': 'Menambahkan Kolom Gender', 'Parent Activity': 'Development', 'Phase': 'DEVELOPMENT', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-21', 'End Date (YYYY-MM-DD)': '2026-05-22', 'Duration Days': 2, 'Mandays': 2, 'Assigned Resource': 'Fazri', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 15 },
    { 'No': 16, 'Activity Name': 'Menambahkan Kolom Gender', 'Parent Activity': 'Development', 'Phase': 'DEVELOPMENT', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-21', 'End Date (YYYY-MM-DD)': '2026-05-22', 'Duration Days': 2, 'Mandays': 2, 'Assigned Resource': 'Tubagus', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 16 },
    { 'No': 17, 'Activity Name': 'Penyesuaian Periode IJP diganti dari Periode Menjadi Perbulan', 'Parent Activity': 'Development', 'Phase': 'DEVELOPMENT', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-25', 'End Date (YYYY-MM-DD)': '2026-05-25', 'Duration Days': 1, 'Mandays': 1, 'Assigned Resource': 'Jansen', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 17 },
    { 'No': 18, 'Activity Name': 'Penyesuaian  SJF', 'Parent Activity': 'Development', 'Phase': 'DEVELOPMENT', 'Feature': '', 'Sub Feature': '', 'Details': '( Nambah 1 Filter Job Family, nambah 1 kolom Job Family , Check box SJF Semua Tab Job Person Matching Dashboard )', 'Start Date (YYYY-MM-DD)': '2026-05-25', 'End Date (YYYY-MM-DD)': '2026-05-26', 'Duration Days': 2, 'Mandays': 2, 'Assigned Resource': 'Dean', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 18 },
    { 'No': 19, 'Activity Name': 'Penyesuaian Detail History IJP', 'Parent Activity': 'Development', 'Phase': 'DEVELOPMENT', 'Feature': '', 'Sub Feature': '', 'Details': ' (Directoreate, Location , Band) ', 'Start Date (YYYY-MM-DD)': '2026-05-26', 'End Date (YYYY-MM-DD)': '2026-05-26', 'Duration Days': 1, 'Mandays': 1, 'Assigned Resource': 'Fazri', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 19 },
    { 'No': 20, 'Activity Name': 'Penyesuaian kolom Download Excel & CSV', 'Parent Activity': 'Development', 'Phase': 'DEVELOPMENT', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-26', 'End Date (YYYY-MM-DD)': '2026-05-26', 'Duration Days': 1, 'Mandays': 1, 'Assigned Resource': 'Tubagus', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 20 },
    { 'No': 21, 'Activity Name': 'SIT', 'Parent Activity': '', 'Phase': 'SIT', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-25', 'End Date (YYYY-MM-DD)': '2026-05-28', 'Duration Days': 3, 'Mandays': 3, 'Assigned Resource': 'Sayyid', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 21 },
    { 'No': 22, 'Activity Name': 'Create SRS', 'Parent Activity': '', 'Phase': 'SRS', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-26', 'End Date (YYYY-MM-DD)': '2026-05-28', 'Duration Days': 2, 'Mandays': 2, 'Assigned Resource': 'Sayyid', 'Progress (%)': 100, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 22 },
    { 'No': 23, 'Activity Name': 'FUT dan Deploy', 'Parent Activity': '', 'Phase': 'FUT', 'Feature': '', 'Sub Feature': '', 'Details': '', 'Start Date (YYYY-MM-DD)': '2026-05-29', 'End Date (YYYY-MM-DD)': '2026-05-29', 'Duration Days': 1, 'Mandays': 1, 'Assigned Resource': 'Rayo', 'Progress (%)': 0, 'Is Milestone (YES/NO)': 'NO', 'Sort Order': 23 }
  ];

  const timelineSheet = XLSX.utils.json_to_sheet(defaultTimelineData);

  // Set Column Widths for readability
  timelineSheet['!cols'] = [
    { wch: 6 },  // No
    { wch: 45 }, // Activity Name
    { wch: 30 }, // Parent Activity
    { wch: 15 }, // Phase
    { wch: 20 }, // Feature
    { wch: 20 }, // Sub Feature
    { wch: 50 }, // Details
    { wch: 20 }, // Start Date
    { wch: 20 }, // End Date
    { wch: 24 }, // Actual Start Date
    { wch: 24 }, // Actual End Date
    { wch: 15 }, // Duration
    { wch: 12 }, // Mandays
    { wch: 25 }, // Assigned Resource
    { wch: 15 }, // Progress
    { wch: 22 }, // Is Milestone
    { wch: 12 }, // Sort Order
  ];

  XLSX.utils.book_append_sheet(workbook, timelineSheet, 'Timeline');

  // 2. Map Resources to Sheet 2
  const defaultResourceRows = [
    { 'No': 1, 'Member Name': 'Sayyid', 'Role': 'Business Analyst', 'Email': 'sayyid@mii.co.id', 'Employee ID': 'EMP-SAYYID' },
    { 'No': 2, 'Member Name': 'Dean', 'Role': 'Developer Back-End', 'Email': 'dean@mii.co.id', 'Employee ID': 'EMP-DEAN' },
    { 'No': 3, 'Member Name': 'Fazri', 'Role': 'Developer Back-End', 'Email': 'fazri@mii.co.id', 'Employee ID': 'EMP-FAZRI' },
    { 'No': 4, 'Member Name': 'Jansen', 'Role': 'Developer Back-End', 'Email': 'jansen@mii.co.id', 'Employee ID': 'EMP-JANSEN' },
    { 'No': 5, 'Member Name': 'Tubagus', 'Role': 'Developer Back-End', 'Email': 'tubagus@mii.co.id', 'Employee ID': 'EMP-TUBAGUS' },
    { 'No': 6, 'Member Name': 'Rayo', 'Role': 'Technical Lead', 'Email': 'rayo@mii.co.id', 'Employee ID': 'EMP-RAYO' }
  ];

  const liveResourceRows = members.map((m, idx) => ({
    'No': idx + 1,
    'Member Name': m.user?.fullName || m.user?.email || 'N/A',
    'Role': m.role?.name || 'Resource',
    'Email': m.user?.email || '-',
    'Employee ID': m.user?.employeeId || m.memberId
  }));

  // Combine live project members and default HCM-2026-011 reference members to ensure a complete reference list
  const combinedResourceMap = new Map<string, any>();

  // Add live project members first
  liveResourceRows.forEach(row => {
    combinedResourceMap.set(row['Member Name'].toLowerCase(), row);
  });

  // Add default reference members if not already present
  defaultResourceRows.forEach(row => {
    if (!combinedResourceMap.has(row['Member Name'].toLowerCase())) {
      combinedResourceMap.set(row['Member Name'].toLowerCase(), row);
    }
  });

  const finalResourceRows = Array.from(combinedResourceMap.values()).map((row, idx) => ({
    ...row,
    'No': idx + 1
  }));

  const resourceSheet = XLSX.utils.json_to_sheet(finalResourceRows);

  resourceSheet['!cols'] = [
    { wch: 6 },
    { wch: 30 },
    { wch: 20 },
    { wch: 30 },
    { wch: 35 }
  ];

  XLSX.utils.book_append_sheet(workbook, resourceSheet, 'Resources Reference');

  // 3. Add Petunjuk & Aturan Pengisian Sheet
  const instructionsRows = [
    {
      'No': 1,
      'Komponen / Kolom': 'Parent Activity (Task Induk vs Subtask)',
      'Aturan & Panduan': 'Untuk membuat Subtask, isi kolom "Parent Activity" dengan Nama Aktivitas persis dari task induknya. Kosongkan kolom "Parent Activity" untuk task level utama.'
    },
    {
      'No': 2,
      'Komponen / Kolom': 'Perhitungan Mandays Task Parent',
      'Aturan & Panduan': 'Mandays pada Task Parent otomatis dihitung oleh sistem sebagai JUMLAH TOTAL dari mandays seluruh subtask di bawahnya. Nilai mandays di Excel dapat diisi estimasi awal atau dibiarkan dihitung sistem.'
    },
    {
      'No': 3,
      'Komponen / Kolom': 'Perhitungan Progress (%) Task Parent',
      'Aturan & Panduan': 'Progress (%) pada Task Parent otomatis dihitung proporsional berbobot mandays dari seluruh subtask-nya: ∑(mandays × progress) ÷ total mandays.'
    },
    {
      'No': 4,
      'Komponen / Kolom': 'Tanggal Mulai & Selesai Task Parent',
      'Aturan & Panduan': 'Tanggal Mulai dan Selesai pada Task Parent otomatis disinkronkan mengikuti tanggal mulai paling awal dan tanggal selesai paling akhir dari subtask-subtasknya.'
    },
    {
      'No': 5,
      'Komponen / Kolom': 'Assigned Resource pada Task Parent',
      'Aturan & Panduan': 'Task Parent berfungsi sebagai wadah ringkasan (summary container) sehingga TIDAK DITUGASKAN ke resource tertentu. Kosongkan kolom "Assigned Resource" pada Task Parent. Penugasan resource dilakukan pada masing-masing Subtask atau Standalone Task.'
    },
    {
      'No': 6,
      'Komponen / Kolom': 'Total Mandays Proyek',
      'Aturan & Panduan': 'Total Mandays keseluruhan proyek dihitung murni dari Task Parent dan Standalone Task (root task), sehingga Subtask TIDAK PERNAH dihitung ganda.'
    },
    {
      'No': 7,
      'Komponen / Kolom': 'Referensi Nama Resource',
      'Aturan & Panduan': 'Gunakan nama resource yang sesuai pada sheet "Resources Reference". Jika nama baru dimasukkan, sistem akan otomatis mendaftarkannya ke dalam tim proyek.'
    }
  ];

  const instructionsSheet = XLSX.utils.json_to_sheet(instructionsRows);
  instructionsSheet['!cols'] = [
    { wch: 6 },
    { wch: 40 },
    { wch: 90 }
  ];
  XLSX.utils.book_append_sheet(workbook, instructionsSheet, 'Petunjuk Pengisian');

  // 4. Export File
  const rawProjectName = project.name || project.projectCode || 'Project';
  const cleanProjectName = sanitizeExcelFileName(rawProjectName);

  const dateStr = new Date().toISOString().split('T')[0];
  const fileName = `Timeline_${cleanProjectName}_${dateStr}.xlsx`;

  XLSX.writeFile(workbook, fileName);
}

function sanitizeExcelFileName(rawName: string): string {
  const withoutControlChars = Array.from(rawName)
    .filter((ch) => ch.charCodeAt(0) >= 0x20)
    .join('');
  return withoutControlChars
    .replace(/[\\/:*?"<>|]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_');
}

export interface ParseExcelResult {
  rows: ParsedExcelRow[];
  resourceRoles: Record<string, string>;
}

export function parseTimelineExcel(
  file: File,
  existingActivities: ProjectActivity[],
  _members?: ProjectMember[]
): Promise<ParseExcelResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array', cellDates: true });

        // 1. Pick first sheet for Timeline
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonRows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        // 2. Parse Sheet 2 for Resources Reference if present
        const resourceRoles: Record<string, string> = {};
        if (workbook.SheetNames.length > 1) {
          const resourceSheetName = workbook.SheetNames[1];
          const resourceWorksheet = workbook.Sheets[resourceSheetName];
          const resourceJson: any[] = XLSX.utils.sheet_to_json(resourceWorksheet, { defval: '' });

          resourceJson.forEach(row => {
            const getResVal = (possibleKeys: string[]): string => {
              for (const key of Object.keys(row)) {
                if (possibleKeys.some(k => k.toLowerCase() === key.trim().toLowerCase())) {
                  return String(row[key] || '').trim();
                }
              }
              return '';
            };

            const memberName = getResVal(['Member Name', 'Name', 'Nama Member', 'Resource Name', 'Nama']);
            const roleName = getResVal(['Role', 'Peran', 'Jabatan']);

            if (memberName && roleName) {
              resourceRoles[memberName.toLowerCase()] = roleName;
            }
          });
        }

        const existingMap = new Map<string, ProjectActivity>();
        existingActivities.forEach(act => {
          existingMap.set(act.activityName.trim().toLowerCase(), act);
        });

        const parsedRows: ParsedExcelRow[] = jsonRows.map((row, idx) => {
          const errors: string[] = [];

          // Column resolution (case insensitive key lookup)
          const getVal = (possibleKeys: string[]): string => {
            for (const key of Object.keys(row)) {
              if (possibleKeys.some(k => k.toLowerCase() === key.trim().toLowerCase())) {
                return String(row[key] || '').trim();
              }
            }
            return '';
          };

          const activityName = getVal(['Activity Name', 'Nama Aktivitas', 'Task Name', 'Activity']);
          const parentName = getVal(['Parent Activity', 'Aktivitas Utama', 'Parent']);
          const phase = getVal(['Phase', 'Tahapan']);
          const feature = getVal(['Feature', 'Modul', 'Feature / Modul']);
          const subFeature = getVal(['Sub Feature', 'SubModul']);
          const details = getVal(['Details', 'Deskripsi', 'Detail']);

          let startDate = getVal(['Start Date (YYYY-MM-DD)', 'Start Date', 'Tanggal Mulai', 'Start Date (Plan)', 'Tanggal Mulai (Plan)']);
          let endDate = getVal(['End Date (YYYY-MM-DD)', 'End Date', 'Tanggal Selesai', 'End Date (Plan)', 'Tanggal Selesai (Plan)']);

          let actualStartDate = getVal(['Actual Start Date (YYYY-MM-DD)', 'Actual Start Date', 'Tanggal Mulai Aktual', 'Tanggal Mulai Actual', 'Actual Start']);
          let actualEndDate = getVal(['Actual End Date (YYYY-MM-DD)', 'Actual End Date', 'Tanggal Selesai Aktual', 'Tanggal Selesai Actual', 'Actual End']);

          // Format Date helper if Excel returned Date object string
          if (startDate && startDate.includes('T')) startDate = startDate.split('T')[0];
          if (endDate && endDate.includes('T')) endDate = endDate.split('T')[0];
          if (actualStartDate && actualStartDate.includes('T')) actualStartDate = actualStartDate.split('T')[0];
          if (actualEndDate && actualEndDate.includes('T')) actualEndDate = actualEndDate.split('T')[0];

          // Default fallback to Plan if Actual is empty
          if (!actualStartDate && startDate) actualStartDate = startDate;
          if (!actualEndDate && endDate) actualEndDate = endDate;

          const durationDaysVal = getVal(['Duration Days', 'Duration', 'Durasi']);
          const durationDays = durationDaysVal
            ? Math.round(Number(durationDaysVal))
            : (startDate && endDate ? calculateCalendarDays(startDate, endDate) : undefined);

          const mandaysVal = getVal(['Mandays', 'Man Days']);
          const mandays = mandaysVal
            ? Math.round(Number(mandaysVal))
            : (startDate && endDate ? calculateWorkingMandays(startDate, endDate) : undefined);

          const assignedToName = getVal(['Assigned Resource', 'Resource', 'Petugas', 'Assigned To']);

          const progressVal = getVal(['Progress (%)', 'Progress', 'Progress Pct']);
          const progressPct = progressVal !== '' ? Math.round(Math.min(100, Math.max(0, Number(progressVal)))) : 0;

          const milestoneVal = getVal(['Is Milestone (YES/NO)', 'Is Milestone', 'Milestone']).toUpperCase();
          const isMilestone = milestoneVal === 'YES' || milestoneVal === 'TRUE' || milestoneVal === '1' || milestoneVal === 'YA';

          const sortOrderVal = getVal(['Sort Order', 'Urutan']);
          const sortOrder = sortOrderVal ? Math.round(Number(sortOrderVal)) : idx + 1;

          if (!activityName) {
            errors.push('Nama Aktivitas tidak boleh kosong');
          }

          if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
            errors.push('Tanggal Selesai (Plan) tidak boleh lebih kecil dari Tanggal Mulai (Plan)');
          }

          if (actualStartDate && actualEndDate && new Date(actualStartDate) > new Date(actualEndDate)) {
            errors.push('Tanggal Selesai (Actual) tidak boleh lebih kecil dari Tanggal Mulai (Actual)');
          }

          // Duplicate check
          const existing = existingMap.get(activityName.toLowerCase());

          return {
            rowIndex: idx + 2, // 1-based index + header line
            activityName,
            parentName,
            phase: phase || 'DEVELOPMENT',
            feature,
            subFeature,
            details,
            startDate,
            endDate,
            actualStartDate,
            actualEndDate,
            durationDays,
            mandays,
            assignedToName,
            progressPct,
            isMilestone,
            sortOrder,
            isDuplicate: Boolean(existing),
            existingActivityId: existing?.id,
            errors
          };
        });

        resolve({
          rows: parsedRows.filter(r => r.activityName !== ''),
          resourceRoles
        });
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = (error) => reject(error);
    reader.readAsArrayBuffer(file);
  });
}

export function exportTimelineGanttToExcel(
  project: Project,
  activities: ProjectActivity[],
  members: ProjectMember[],
  holidays?: Holiday[] | Map<string, Holiday>
) {
  const workbook = XLSX.utils.book_new();
  const holidayMap = holidays instanceof Map ? holidays : createHolidayMap(holidays || []);

  // 1. Sort activities hierarchically
  const rootActivities = activities
    .filter(a => !a.parentId)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  const sortedActivities: ProjectActivity[] = [];
  rootActivities.forEach(parent => {
    sortedActivities.push(parent);
    const children = activities
      .filter(a => a.parentId === parent.id)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    sortedActivities.push(...children);
  });

  // Handle any orphaned activities
  activities.forEach(a => {
    if (!sortedActivities.find(sa => sa.id === a.id)) {
      sortedActivities.push(a);
    }
  });

  const memberMap = new Map<string, string>();
  members.forEach(m => {
    const name = m.user?.fullName || m.user?.email || `Member-${m.memberId}`;
    if (m.memberId) memberMap.set(m.memberId, name);
    if (m.user?.id) memberMap.set(m.user.id, name);
  });

  const parentMap = new Map<string, string>();
  activities.forEach(a => parentMap.set(a.id, a.activityName));

  // Helper to check if an activity is overdue
  const isOverdue = (act: ProjectActivity) => {
    if (act.progressPct === 100 || act.isMilestone) return false;
    if (!act.endDate) return false;
    const end = parseLocalDate(act.endDate);
    return end ? isAfter(new Date(), end) : false;
  };

  // 2. Calculate Timeline Days for Gantt Matrix Columns
  const validDates: Date[] = [];
  const projStart = parseLocalDate(project.startDate);
  const projEnd = parseLocalDate(project.endDate);
  if (projStart) validDates.push(projStart);
  if (projEnd) validDates.push(projEnd);

  activities.forEach(act => {
    if (act.startDate) {
      const actStart = parseLocalDate(act.startDate);
      if (actStart) validDates.push(actStart);
    }
    if (act.endDate) {
      const actEnd = parseLocalDate(act.endDate);
      if (actEnd) validDates.push(actEnd);
    }
  });

  let minDate: Date;
  let maxDate: Date;

  if (validDates.length > 0) {
    const timestamps = validDates.map(d => d.getTime());
    minDate = new Date(Math.min(...timestamps));
    maxDate = new Date(Math.max(...timestamps));
  } else {
    minDate = new Date();
    maxDate = addDays(new Date(), 30);
  }

  if (minDate > maxDate) {
    maxDate = minDate;
  }

  const paddedStart = startOfWeek(minDate, { weekStartsOn: 1 });
  const paddedEnd = endOfWeek(maxDate, { weekStartsOn: 1 });

  const days: {
    date: Date;
    dateStr: string;
    dateIso: string;
    label: string;
    isWeekend: boolean;
    isHoliday: boolean;
    holidayName: string;
  }[] = [];
  let currentDay = paddedStart;
  while (currentDay <= paddedEnd && days.length < 180) { // cap at 180 days max for Excel
    const dStr = formatDate(currentDay, 'input');
    const dIso = formatDate(currentDay, 'iso');
    const holiday = holidayMap.get(dIso);
    const isHoliday = Boolean(holiday);
    const dayNameShort = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][currentDay.getDay()];
    const dLabel = `${dayNameShort}, ${formatDate(currentDay, 'short')}`;
    days.push({
      date: currentDay,
      dateStr: dStr,
      dateIso: dIso,
      label: dLabel,
      isWeekend: currentDay.getDay() === 0 || currentDay.getDay() === 6,
      isHoliday,
      holidayName: holiday?.name || ''
    });
    currentDay = addDays(currentDay, 1);
  }

  // 3. Build Gantt Timeline Rows with 2-Tier Header
  const baseHeaderNames = [
    'No',
    'Activity Name',
    'Feature / Module',
    'Sub Feature',
    'Details',
    'Plan Start Date',
    'Plan End Date',
    'Actual Start Date',
    'Actual End Date',
    'Duration (Days)',
    'Mandays',
    'Assigned Resource',
    'Progress',
    'Status',
    'Is Milestone',
  ];
  const baseColCount = baseHeaderNames.length;

  // Group days by Month & Year for the 2-tier top header
  const monthGroups: { label: string; yearMonth: string; startCol: number; endCol: number; dayCount: number }[] = [];
  days.forEach((d, dIdx) => {
    const ym = `${d.date.getFullYear()}-${d.date.getMonth()}`;
    const colIdx = baseColCount + dIdx;
    const existing = monthGroups.find(g => g.yearMonth === ym);
    if (existing) {
      existing.dayCount++;
      existing.endCol = colIdx;
    } else {
      const monthName = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(d.date);
      monthGroups.push({
        label: monthName,
        yearMonth: ym,
        startCol: colIdx,
        endCol: colIdx,
        dayCount: 1
      });
    }
  });

  // Header Row 0 (Top: Month & Year)
  const headerRow0: (string | number)[] = [...baseHeaderNames];
  days.forEach((_, dIdx) => {
    const colIdx = baseColCount + dIdx;
    const group = monthGroups.find(g => g.startCol === colIdx);
    headerRow0.push(group ? group.label : '');
  });

  // Header Row 1 (Bottom: Day Name & Date)
  const headerRow1: (string | number)[] = [...baseHeaderNames];
  days.forEach((d) => {
    const dayNameShort = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][d.date.getDay()];
    headerRow1.push(`${dayNameShort} ${d.date.getDate()}`);
  });

  // Data Rows (Row 2 onwards)
  const dataRows: (string | number)[][] = sortedActivities.map((act, idx) => {
    const actStart = act.startDate ? parseLocalDate(act.startDate) : null;
    const actEnd = act.endDate ? parseLocalDate(act.endDate) : null;
    const overdue = isOverdue(act);

    let statusText = 'Not Started';
    if (act.isMilestone) {
      statusText = 'Milestone';
    } else if (act.progressPct === 100) {
      statusText = 'Completed';
    } else if (overdue) {
      statusText = 'Overdue';
    } else if ((act.progressPct || 0) > 0) {
      statusText = 'In Progress';
    }

    const planStart = act.startDate ? act.startDate.split('T')[0] : '';
    const planEnd = act.endDate ? act.endDate.split('T')[0] : '';
    const actualStart = act.actualStart ? act.actualStart.split('T')[0] : '';
    const actualEnd = act.actualEnd ? act.actualEnd.split('T')[0] : '';

    const hasChildren = activities.some(a => a.parentId === act.id);
    const rowData: (string | number)[] = [
      idx + 1,
      act.parentId ? `  ↳ ${act.activityName}` : act.activityName,
      act.feature || '',
      act.subFeature || '',
      act.details || '',
      planStart,
      planEnd,
      actualStart,
      actualEnd,
      act.durationDays !== undefined ? Math.round(Number(act.durationDays)) : '',
      act.mandays !== undefined ? Math.round(Number(act.mandays)) : '',
      hasChildren ? '-' : (act.assignedToId ? memberMap.get(act.assignedToId) || '' : 'Unassigned'),
      `${Math.round(act.progressPct || 0)}%`,
      statusText,
      act.isMilestone ? 'YES' : 'NO',
    ];

    days.forEach((d) => {
      // Non-working days (Weekends and National Holidays) are strictly empty (dikosongi)
      if (d.isWeekend || d.isHoliday) {
        rowData.push('');
        return;
      }

      let cellValue = '';
      if (act.isMilestone) {
        const mDate = actStart || actEnd;
        if (mDate && formatDate(mDate, 'input') === d.dateStr) {
          cellValue = '◆';
        }
      } else if (actStart && actEnd) {
        if (actStart <= d.date && actEnd >= d.date) {
          if (act.progressPct === 100) {
            cellValue = '✓';
          } else if (overdue) {
            cellValue = '!';
          } else {
            cellValue = '■';
          }
        }
      }
      rowData.push(cellValue);
    });

    return rowData;
  });

  const ganttSheet = XLSX.utils.aoa_to_sheet(
    dataRows.length > 0 ? [headerRow0, headerRow1, ...dataRows] : [headerRow0, headerRow1]
  );

  // Define Merges for 2-Tier Header
  const merges: XLSX.Range[] = [];
  // Merge info columns (0 to baseColCount - 1) vertically across Row 0 and Row 1
  for (let c = 0; c < baseColCount; c++) {
    merges.push({ s: { r: 0, c }, e: { r: 1, c } });
  }
  // Merge month groups horizontally in Row 0
  monthGroups.forEach(mg => {
    if (mg.endCol > mg.startCol) {
      merges.push({ s: { r: 0, c: mg.startCol }, e: { r: 0, c: mg.endCol } });
    }
  });
  ganttSheet['!merges'] = merges;

  // Style Info Column Headers (r = 0 and r = 1, cols 0 to baseColCount - 1)
  for (let c = 0; c < baseColCount; c++) {
    [0, 1].forEach((r) => {
      const cellRef = XLSX.utils.encode_cell({ r, c });
      if (!ganttSheet[cellRef]) ganttSheet[cellRef] = { t: 's', v: '' };
      ganttSheet[cellRef].s = {
        fill: { fgColor: { rgb: '1E293B' } }, // Slate-800
        font: { color: { rgb: 'FFFFFF' }, bold: true, sz: 9 },
        alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
        border: {
          top: { style: 'thin', color: { rgb: '334155' } },
          bottom: { style: 'medium', color: { rgb: '0F172A' } },
          left: { style: 'thin', color: { rgb: '334155' } },
          right: { style: 'thin', color: { rgb: '334155' } }
        }
      };
    });
  }

  // Style Month Group Headers in Row 0 (col baseColCount onwards)
  days.forEach((_, dIdx) => {
    const c = baseColCount + dIdx;
    const cellRef = XLSX.utils.encode_cell({ r: 0, c });
    if (!ganttSheet[cellRef]) ganttSheet[cellRef] = { t: 's', v: '' };
    ganttSheet[cellRef].s = {
      fill: { fgColor: { rgb: '1E3A8A' } }, // Blue-900 / Dark Indigo
      font: { color: { rgb: 'FFFFFF' }, bold: true, sz: 10 },
      alignment: { horizontal: 'center', vertical: 'center' },
      border: {
        top: { style: 'thin', color: { rgb: '172554' } },
        bottom: { style: 'thin', color: { rgb: '172554' } },
        left: { style: 'thin', color: { rgb: '172554' } },
        right: { style: 'thin', color: { rgb: '172554' } }
      }
    };
  });

  // Style Day Headers in Row 1 (col baseColCount onwards) - Highlight Holidays in Red
  days.forEach((d, dIdx) => {
    const c = baseColCount + dIdx;
    const cellRef = XLSX.utils.encode_cell({ r: 1, c });
    if (!ganttSheet[cellRef]) ganttSheet[cellRef] = { t: 's', v: '' };

    let headerBg = '1E293B'; // Slate-800 for weekday
    let topBorderColor = '334155';
    let bottomBorderColor = '0F172A';

    if (d.isHoliday) {
      headerBg = 'DC2626'; // Red-600 for holiday header (matching web Gantt)
      topBorderColor = 'B91C1C';
      bottomBorderColor = '991B1B';
    } else if (d.isWeekend) {
      headerBg = '475569'; // Slate-600 for weekend header
    }

    ganttSheet[cellRef].s = {
      fill: { fgColor: { rgb: headerBg } },
      font: { color: { rgb: 'FFFFFF' }, bold: true, sz: 8 },
      alignment: { horizontal: 'center', vertical: 'center' },
      border: {
        top: { style: 'thin', color: { rgb: topBorderColor } },
        bottom: { style: 'medium', color: { rgb: bottomBorderColor } },
        left: { style: 'thin', color: { rgb: topBorderColor } },
        right: { style: 'thin', color: { rgb: topBorderColor } }
      }
    };
  });

  // Style Data Rows & Color Blocks for Timeline
  sortedActivities.forEach((act, actIdx) => {
    const r = actIdx + 2; // Data rows start at row index 2 (Row 3 in Excel)
    const actStart = act.startDate ? parseLocalDate(act.startDate) : null;
    const actEnd = act.endDate ? parseLocalDate(act.endDate) : null;
    const overdue = isOverdue(act);
    const isChild = Boolean(act.parentId);

    const planStart = act.startDate ? act.startDate.split('T')[0] : '';
    const planEnd = act.endDate ? act.endDate.split('T')[0] : '';
    const actualStart = act.actualStart ? act.actualStart.split('T')[0] : '';
    const actualEnd = act.actualEnd ? act.actualEnd.split('T')[0] : '';

    // Style standard info columns (cols 0 to baseColCount - 1)
    for (let c = 0; c < baseColCount; c++) {
      const cellRef = XLSX.utils.encode_cell({ r, c });
      if (!ganttSheet[cellRef]) {
        ganttSheet[cellRef] = { t: 's', v: '' };
      }

      const isStatusCol = c === 13;
      const isProgressCol = c === 12;
      const isMilestoneCol = c === 14;
      const isNumCol = c === 0 || c === 9 || c === 10;
      const isDateCol = c >= 5 && c <= 8;
      const isActualStartCol = c === 7;
      const isActualEndCol = c === 8;

      const cellStyle: any = {
        font: { sz: 9, color: { rgb: isChild ? '334155' : '0F172A' }, bold: !isChild },
        alignment: {
          vertical: 'center',
          horizontal: isNumCol || isDateCol || isProgressCol || isStatusCol || isMilestoneCol ? 'center' : 'left'
        },
        border: {
          top: { style: 'thin', color: { rgb: 'E2E8F0' } },
          bottom: { style: 'thin', color: { rgb: 'E2E8F0' } },
          left: { style: 'thin', color: { rgb: 'E2E8F0' } },
          right: { style: 'thin', color: { rgb: 'E2E8F0' } }
        },
        fill: { fgColor: { rgb: isChild ? 'F8FAFC' : 'FFFFFF' } }
      };

      // Highlight Status column with soft badges
      if (isStatusCol) {
        if (act.isMilestone) {
          cellStyle.fill = { fgColor: { rgb: 'FEF3C7' } }; // Amber-100
          cellStyle.font = { color: { rgb: '92400E' }, bold: true, sz: 9 };
        } else if (act.progressPct === 100) {
          cellStyle.fill = { fgColor: { rgb: 'D1FAE5' } }; // Emerald-100
          cellStyle.font = { color: { rgb: '065F46' }, bold: true, sz: 9 };
        } else if (overdue) {
          cellStyle.fill = { fgColor: { rgb: 'FEE2E2' } }; // Rose-100
          cellStyle.font = { color: { rgb: '991B1B' }, bold: true, sz: 9 };
        } else if ((act.progressPct || 0) > 0) {
          cellStyle.fill = { fgColor: { rgb: 'DBEAFE' } }; // Blue-100
          cellStyle.font = { color: { rgb: '1E40AF' }, bold: true, sz: 9 };
        }
      }

      // Highlight Actual Start Date if different from Plan Start Date
      if (isActualStartCol && actualStart && planStart && actualStart !== planStart) {
        if (actualStart > planStart) {
          // Started late (amber)
          cellStyle.fill = { fgColor: { rgb: 'FEF3C7' } }; // Amber-100
          cellStyle.font = { color: { rgb: '92400E' }, bold: true, sz: 9 };
          cellStyle.border = {
            top: { style: 'thin', color: { rgb: 'FCD34D' } },
            bottom: { style: 'thin', color: { rgb: 'FCD34D' } },
            left: { style: 'thin', color: { rgb: 'FCD34D' } },
            right: { style: 'thin', color: { rgb: 'FCD34D' } }
          };
        } else {
          // Started early (emerald)
          cellStyle.fill = { fgColor: { rgb: 'D1FAE5' } }; // Emerald-100
          cellStyle.font = { color: { rgb: '065F46' }, bold: true, sz: 9 };
          cellStyle.border = {
            top: { style: 'thin', color: { rgb: '6EE7B7' } },
            bottom: { style: 'thin', color: { rgb: '6EE7B7' } },
            left: { style: 'thin', color: { rgb: '6EE7B7' } },
            right: { style: 'thin', color: { rgb: '6EE7B7' } }
          };
        }
      }

      // Highlight Actual End Date if different from Plan End Date
      if (isActualEndCol && actualEnd && planEnd && actualEnd !== planEnd) {
        if (actualEnd > planEnd) {
          // Delayed (Rose-100)
          cellStyle.fill = { fgColor: { rgb: 'FEE2E2' } }; // Rose-100
          cellStyle.font = { color: { rgb: '991B1B' }, bold: true, sz: 9 };
          cellStyle.border = {
            top: { style: 'thin', color: { rgb: 'FCA5A5' } },
            bottom: { style: 'thin', color: { rgb: 'FCA5A5' } },
            left: { style: 'thin', color: { rgb: 'FCA5A5' } },
            right: { style: 'thin', color: { rgb: 'FCA5A5' } }
          };
        } else {
          // Early (Emerald-100)
          cellStyle.fill = { fgColor: { rgb: 'D1FAE5' } }; // Emerald-100
          cellStyle.font = { color: { rgb: '065F46' }, bold: true, sz: 9 };
          cellStyle.border = {
            top: { style: 'thin', color: { rgb: '6EE7B7' } },
            bottom: { style: 'thin', color: { rgb: '6EE7B7' } },
            left: { style: 'thin', color: { rgb: '6EE7B7' } },
            right: { style: 'thin', color: { rgb: '6EE7B7' } }
          };
        }
      }

      ganttSheet[cellRef].s = cellStyle;
    }

    // Style Timeline Day Columns (col baseColCount onwards) - Matching Application Gantt Chart Colors
    days.forEach((d, dIdx) => {
      const c = baseColCount + dIdx;
      const cellRef = XLSX.utils.encode_cell({ r, c });
      if (!ganttSheet[cellRef]) {
        ganttSheet[cellRef] = { t: 's', v: '' };
      }

      // Holidays are strictly empty and tinted soft red (matching web Gantt chart)
      if (d.isHoliday) {
        ganttSheet[cellRef].v = '';
        ganttSheet[cellRef].s = {
          fill: { fgColor: { rgb: 'FEF2F2' } }, // Soft red tint for national holiday
          alignment: { horizontal: 'center', vertical: 'center' },
          border: {
            top: { style: 'hair', color: { rgb: 'FECACA' } },
            bottom: { style: 'hair', color: { rgb: 'FECACA' } },
            left: { style: 'hair', color: { rgb: 'FECACA' } },
            right: { style: 'hair', color: { rgb: 'FECACA' } }
          }
        };
        return;
      }

      // Weekends are strictly empty (dikosongi)
      if (d.isWeekend) {
        ganttSheet[cellRef].v = '';
        ganttSheet[cellRef].s = {
          fill: { fgColor: { rgb: 'F1F5F9' } }, // Soft slate background for weekends
          alignment: { horizontal: 'center', vertical: 'center' },
          border: {
            top: { style: 'hair', color: { rgb: 'E2E8F0' } },
            bottom: { style: 'hair', color: { rgb: 'E2E8F0' } },
            left: { style: 'hair', color: { rgb: 'E2E8F0' } },
            right: { style: 'hair', color: { rgb: 'E2E8F0' } }
          }
        };
        return;
      }

      const mDate = actStart || actEnd;
      const isMilestoneOnDay = act.isMilestone && mDate && formatDate(mDate, 'input') === d.dateStr;
      const isActiveOnDay = !act.isMilestone && actStart && actEnd && (actStart <= d.date && actEnd >= d.date);

      if (isMilestoneOnDay) {
        // Milestone -> Matching app Gantt chart: Amber (#F59E0B)
        ganttSheet[cellRef].v = '◆';
        ganttSheet[cellRef].s = {
          fill: { fgColor: { rgb: 'F59E0B' } }, // Amber-500
          font: { color: { rgb: 'FFFFFF' }, bold: true, sz: 10 },
          alignment: { horizontal: 'center', vertical: 'center' },
          border: {
            top: { style: 'thin', color: { rgb: 'D97706' } },
            bottom: { style: 'thin', color: { rgb: 'D97706' } },
            left: { style: 'thin', color: { rgb: 'D97706' } },
            right: { style: 'thin', color: { rgb: 'D97706' } }
          }
        };
      } else if (isActiveOnDay) {
        if (act.progressPct === 100) {
          // Completed (Selesai) -> Matching app Gantt: Emerald / Teal (#10B981)
          ganttSheet[cellRef].v = '✓';
          ganttSheet[cellRef].s = {
            fill: { fgColor: { rgb: '10B981' } }, // Emerald-500
            font: { color: { rgb: 'FFFFFF' }, bold: true, sz: 10 },
            alignment: { horizontal: 'center', vertical: 'center' },
            border: {
              top: { style: 'thin', color: { rgb: '059669' } },
              bottom: { style: 'thin', color: { rgb: '059669' } },
              left: { style: 'thin', color: { rgb: '059669' } },
              right: { style: 'thin', color: { rgb: '059669' } }
            }
          };
        } else if (overdue) {
          // Overdue -> Matching app Gantt: Rose / Red (#EF4444)
          ganttSheet[cellRef].v = '!';
          ganttSheet[cellRef].s = {
            fill: { fgColor: { rgb: 'EF4444' } }, // Red-500
            font: { color: { rgb: 'FFFFFF' }, bold: true, sz: 10 },
            alignment: { horizontal: 'center', vertical: 'center' },
            border: {
              top: { style: 'thin', color: { rgb: 'DC2626' } },
              bottom: { style: 'thin', color: { rgb: 'DC2626' } },
              left: { style: 'thin', color: { rgb: 'DC2626' } },
              right: { style: 'thin', color: { rgb: 'DC2626' } }
            }
          };
        } else {
          // On Progress -> Matching app Gantt: Blue / Indigo (#3B82F6)
          ganttSheet[cellRef].v = '■';
          ganttSheet[cellRef].s = {
            fill: { fgColor: { rgb: '3B82F6' } }, // Blue-500
            font: { color: { rgb: 'FFFFFF' }, bold: true, sz: 10 },
            alignment: { horizontal: 'center', vertical: 'center' },
            border: {
              top: { style: 'thin', color: { rgb: '2563EB' } },
              bottom: { style: 'thin', color: { rgb: '2563EB' } },
              left: { style: 'thin', color: { rgb: '2563EB' } },
              right: { style: 'thin', color: { rgb: '2563EB' } }
            }
          };
        }
      } else {
        // Inactive day for this activity
        ganttSheet[cellRef].s = {
          fill: { fgColor: { rgb: actIdx % 2 === 0 ? 'F8FAFC' : 'FFFFFF' } },
          alignment: { horizontal: 'center', vertical: 'center' },
          border: {
            top: { style: 'hair', color: { rgb: 'E2E8F0' } },
            bottom: { style: 'hair', color: { rgb: 'E2E8F0' } },
            left: { style: 'hair', color: { rgb: 'E2E8F0' } },
            right: { style: 'hair', color: { rgb: 'E2E8F0' } }
          }
        };
      }
    });
  });

  // Auto-set column widths for Gantt sheet
  const baseCols = [
    { wch: 6 },  // No
    { wch: 42 }, // Activity Name
    { wch: 20 }, // Feature
    { wch: 20 }, // Sub Feature
    { wch: 35 }, // Details
    { wch: 14 }, // Plan Start Date
    { wch: 14 }, // Plan End Date
    { wch: 15 }, // Actual Start Date
    { wch: 15 }, // Actual End Date
    { wch: 14 }, // Duration
    { wch: 11 }, // Mandays
    { wch: 24 }, // Assigned Resource
    { wch: 11 }, // Progress
    { wch: 14 }, // Status
    { wch: 13 }, // Is Milestone
  ];
  const dayCols = days.map(() => ({ wch: 8 }));
  ganttSheet['!cols'] = [...baseCols, ...dayCols];

  // Freeze Panes: Freeze No (col A) and Activity Name (col B), plus Header rows (row 1 & row 2)
  ganttSheet['!views'] = [
    {
      state: 'frozen',
      xSplit: 2,
      ySplit: 2,
      topLeftCell: 'C3',
      activePane: 'bottomRight'
    }
  ];
  (ganttSheet as any)['!freeze'] = { xSplit: 2, ySplit: 2, topLeftCell: 'C3' };

  // 4. Build Project Overview Sheet
  const rootActivitiesForOverview = activities.filter(a => !a.parentId);
  const targetActivitiesForOverview = rootActivitiesForOverview.length > 0 ? rootActivitiesForOverview : activities;
  const totalInputMandays = targetActivitiesForOverview.reduce((acc, curr) => acc + Math.round(curr.mandays || 0), 0);
  const completedCount = activities.filter(a => a.progressPct === 100).length;
  const milestoneCount = activities.filter(a => a.isMilestone).length;

  const calculatedProgress = calculateProjectProgress(targetActivitiesForOverview);
  const { actualStart, actualEnd } = calculateProjectSchedule(targetActivitiesForOverview, project.startDate, project.endDate);
  const actualStartStr = formatDate(actualStart, 'short') || '-';
  const actualEndStr = formatDate(actualEnd, 'short') || '-';
  const projectVariance = getScheduleVariance(project.startDate, project.endDate, actualStart, actualEnd);

  const overviewRows = [
    { 'Attribute': 'Project Name', 'Value': project.name },
    { 'Attribute': 'Project Code', 'Value': project.projectCode || `PRJ-${project.id}` },
    { 'Attribute': 'Customer', 'Value': project.customer || '-' },
    { 'Attribute': 'Platform', 'Value': project.platform || '-' },
    { 'Attribute': 'Status', 'Value': project.status || '-' },
    { 'Attribute': 'Overall Progress', 'Value': `${calculatedProgress}%` },
    { 'Attribute': 'Planned Mandays', 'Value': `${Math.round(project.totalMandays || 0)} md` },
    { 'Attribute': 'Actual Mandays', 'Value': `${Math.round(totalInputMandays)} md` },
    { 'Attribute': 'Planned Schedule', 'Value': `${formatDate(project.startDate, 'short')} - ${formatDate(project.endDate, 'short')}` },
    { 'Attribute': 'Actual Schedule', 'Value': `${actualStartStr} - ${actualEndStr}` },
    { 'Attribute': 'Client PIC', 'Value': project.picClient || '-' },
    { 'Attribute': 'Internal PIC', 'Value': project.picInternal || '-' },
    { 'Attribute': 'Timeline Remark', 'Value': project.timelineRemark || '-' },
    { 'Attribute': 'Remarks / Notes', 'Value': project.remarks || '-' },
    { 'Attribute': 'Total Activities', 'Value': activities.length },
    { 'Attribute': 'Completed Activities', 'Value': completedCount },
    { 'Attribute': 'Total Milestones', 'Value': milestoneCount },
    { 'Attribute': 'Exported At', 'Value': new Date().toLocaleString('id-ID') },
  ];

  const overviewSheet = XLSX.utils.json_to_sheet(overviewRows);
  overviewSheet['!cols'] = [
    { wch: 25 },
    { wch: 55 }
  ];

  // Style Overview Sheet Headers & Rows
  overviewRows.forEach((rowItem, rIdx) => {
    const r = rIdx + 1;
    const refA = XLSX.utils.encode_cell({ r, c: 0 });
    const refB = XLSX.utils.encode_cell({ r, c: 1 });
    if (overviewSheet[refA]) {
      overviewSheet[refA].s = {
        font: { bold: true, sz: 10, color: { rgb: '334155' } },
        fill: { fgColor: { rgb: 'F1F5F9' } },
        border: {
          top: { style: 'thin', color: { rgb: 'CBD5E1' } },
          bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
          left: { style: 'thin', color: { rgb: 'CBD5E1' } },
          right: { style: 'thin', color: { rgb: 'CBD5E1' } }
        }
      };
    }
    if (overviewSheet[refB]) {
      let bFill = undefined;
      let bFontColor = '0F172A';
      let bBold = false;

      if (rowItem.Attribute === 'Actual Schedule' && projectVariance.isDifferent) {
        bBold = true;
        if (projectVariance.status === 'delayed') {
          bFill = { fgColor: { rgb: 'FEE2E2' } };
          bFontColor = '991B1B';
        } else if (projectVariance.status === 'early') {
          bFill = { fgColor: { rgb: 'D1FAE5' } };
          bFontColor = '065F46';
        } else {
          bFill = { fgColor: { rgb: 'FEF3C7' } };
          bFontColor = '92400E';
        }
      }

      overviewSheet[refB].s = {
        font: { sz: 10, color: { rgb: bFontColor }, bold: bBold },
        fill: bFill,
        border: {
          top: { style: 'thin', color: { rgb: 'CBD5E1' } },
          bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
          left: { style: 'thin', color: { rgb: 'CBD5E1' } },
          right: { style: 'thin', color: { rgb: 'CBD5E1' } }
        }
      };
    }
  });

  // Overview Sheet Header (row 0)
  ['A1', 'B1'].forEach((ref) => {
    if (overviewSheet[ref]) {
      overviewSheet[ref].s = {
        fill: { fgColor: { rgb: '1E293B' } },
        font: { color: { rgb: 'FFFFFF' }, bold: true, sz: 10 },
        alignment: { horizontal: 'center', vertical: 'center' }
      };
    }
  });

  // Append sheets in required order: 1. Project Overview, 2. Gantt Timeline, 3. Resource Allocation
  XLSX.utils.book_append_sheet(workbook, overviewSheet, 'Project Overview');
  XLSX.utils.book_append_sheet(workbook, ganttSheet, 'Gantt Timeline');

  // 5. Build Resource Allocation Sheet
  const resourceRows = members.map((m, idx) => {
    const memberId = m.memberId || m.user?.id;
    const memberName = m.user?.fullName || m.user?.email || 'N/A';
    const assignedActs = activities.filter(a => a.assignedToId === memberId || (a as any).assignedTo?.id === memberId);
    const memberMandays = assignedActs.reduce((acc, curr) => acc + Math.round(curr.mandays || 0), 0);

    return {
      'No': idx + 1,
      'Member Name': memberName,
      'Role': m.role?.name || 'Team Member',
      'Email': m.user?.email || '-',
      'Assigned Activities': assignedActs.length,
      'Total Mandays': Math.round(memberMandays),
      'Tasks Summary': assignedActs.map(a => a.activityName).join('; ') || 'None'
    };
  });

  const resourceSheet = XLSX.utils.json_to_sheet(resourceRows.length > 0 ? resourceRows : [{ 'Info': 'Tidak ada data member' }]);
  resourceSheet['!cols'] = [
    { wch: 6 },
    { wch: 30 },
    { wch: 25 },
    { wch: 30 },
    { wch: 20 },
    { wch: 15 },
    { wch: 50 }
  ];

  // Style Resource Sheet Headers
  const resHeaderKeys = Object.keys(resourceRows[0] || {});
  resHeaderKeys.forEach((_, c) => {
    const ref = XLSX.utils.encode_cell({ r: 0, c });
    if (resourceSheet[ref]) {
      resourceSheet[ref].s = {
        fill: { fgColor: { rgb: '1E293B' } },
        font: { color: { rgb: 'FFFFFF' }, bold: true, sz: 10 },
        alignment: { horizontal: 'center', vertical: 'center' }
      };
    }
  });

  XLSX.utils.book_append_sheet(workbook, resourceSheet, 'Resource Allocation');

  // 6. Download File
  const rawProjectName = project.name || project.projectCode || 'Project';
  const cleanProjectName = sanitizeExcelFileName(rawProjectName);

  const dateStr = new Date().toISOString().split('T')[0];
  const fileName = `Timeline_${cleanProjectName}_${dateStr}.xlsx`;

  XLSX.writeFile(workbook, fileName);
}
