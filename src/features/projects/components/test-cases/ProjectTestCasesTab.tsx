import { useState, useMemo } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Upload,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Edit,
  Trash2,
  Loader2,
  Download,
  X,
} from 'lucide-react';
import {
  useGetProjectTestCases,
  useCreateProjectTestCase,
  useUpdateProjectTestCase,
  useDeleteProjectTestCase,
  useDeleteAllProjectTestCases,
  useUpdateProjectSprintAndCrq,
} from '@/modules/projects/hooks/useProjectTestCases';
import type {
  ProjectTestCase,
  CreateProjectTestCasePayload,
  UpdateProjectTestCasePayload,
} from '@/modules/projects/types';
import { downloadSITExcel } from '@/shared/lib/doc-generator/sitExcelGenerator';
import { downloadUTDocx } from '@/shared/lib/doc-generator/utDocxGenerator';
import { ImportSRSModal } from './ImportSRSModal';
import { EditTestCaseModal } from './EditTestCaseModal';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';

interface ProjectTestCasesTabProps {
  projectId: string;
  projectName?: string;
}

export function ProjectTestCasesTab({ projectId, projectName = 'ODC Project' }: ProjectTestCasesTabProps) {
  const { data: testCases = [], isLoading, refetch } = useGetProjectTestCases(projectId);
  const createMutation = useCreateProjectTestCase(projectId);
  const updateMutation = useUpdateProjectTestCase(projectId);
  const deleteMutation = useDeleteProjectTestCase(projectId);
  const deleteAllMutation = useDeleteAllProjectTestCases(projectId);
  const updateMetaMutation = useUpdateProjectSprintAndCrq(projectId);

  // Filters & Search
  const [search, setSearch] = useState('');
  const [scenarioFilter, setScenarioFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingCase, setEditingCase] = useState<ProjectTestCase | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isDeleteAllOpen, setIsDeleteAllOpen] = useState(false);

  // Generation Loading states
  const [isGeneratingSIT, setIsGeneratingSIT] = useState(false);
  const [isGeneratingUT, setIsGeneratingUT] = useState(false);

  // Sprint & CRQ Metadata State (supports editing, clearing, and auto from upload)
  const [customSprint, setCustomSprint] = useState<string | null>(() => {
    return localStorage.getItem(`pm_tc_sprint_${projectId}`) ?? null;
  });
  const [customCrq, setCustomCrq] = useState<string | null>(() => {
    return localStorage.getItem(`pm_tc_crq_${projectId}`) ?? null;
  });

  const [isEditMetaModalOpen, setIsEditMetaModalOpen] = useState(false);
  const [metaSprintInput, setMetaSprintInput] = useState('');
  const [metaCrqInput, setMetaCrqInput] = useState('');
  const [isSavingMeta, setIsSavingMeta] = useState(false);

  // Derived metadata from first test case or custom state
  const dbSprint = testCases.length > 0 ? (testCases[0].sprintName ?? '') : null;
  const dbCrq = testCases.length > 0 ? (testCases[0].crqNumber ?? '') : null;

  const currentSprint = customSprint !== null
    ? customSprint
    : (dbSprint !== null ? dbSprint : 'Sprint 1');

  const currentCrq = customCrq !== null
    ? customCrq
    : (dbCrq !== null ? dbCrq : 'CRQ-ODC-001');

  const handleOpenEditMeta = () => {
    setMetaSprintInput(currentSprint);
    setMetaCrqInput(currentCrq);
    setIsEditMetaModalOpen(true);
  };

  const handleSaveSprintCrq = async () => {
    const newSprint = metaSprintInput.trim();
    const newCrq = metaCrqInput.trim();
    setIsSavingMeta(true);
    try {
      setCustomSprint(newSprint);
      setCustomCrq(newCrq);
      localStorage.setItem(`pm_tc_sprint_${projectId}`, newSprint);
      localStorage.setItem(`pm_tc_crq_${projectId}`, newCrq);

      if (testCases.length > 0) {
        await updateMetaMutation.mutateAsync({
          sprintName: newSprint || null,
          crqNumber: newCrq || null,
        });
      }
      setIsEditMetaModalOpen(false);
    } catch (err) {
      console.error('Failed to update sprint and CRQ:', err);
    } finally {
      setIsSavingMeta(false);
    }
  };

  const handleClearSprintCrq = async () => {
    setIsSavingMeta(true);
    try {
      setCustomSprint('');
      setCustomCrq('');
      localStorage.setItem(`pm_tc_sprint_${projectId}`, '');
      localStorage.setItem(`pm_tc_crq_${projectId}`, '');

      if (testCases.length > 0) {
        await updateMetaMutation.mutateAsync({
          sprintName: null,
          crqNumber: null,
        });
      }
      setIsEditMetaModalOpen(false);
    } catch (err) {
      console.error('Failed to clear sprint and CRQ:', err);
    } finally {
      setIsSavingMeta(false);
    }
  };

  // Distinct Scenario IDs for filter dropdown
  const scenarioOptions = useMemo(() => {
    const set = new Set<string>();
    testCases.forEach(tc => {
      if (tc.scenarioId) set.add(tc.scenarioId);
    });
    return Array.from(set).sort();
  }, [testCases]);

  // Metrics
  const totalCount = testCases.length;
  const passedCount = testCases.filter(t => t.status === 'Passed').length;
  const failedCount = testCases.filter(t => t.status === 'Failed').length;
  const untestedCount = totalCount - passedCount - failedCount;
  const passPct = totalCount > 0 ? ((passedCount / totalCount) * 100).toFixed(0) : '0';

  // Filtered rows
  const filteredCases = useMemo(() => {
    return testCases.filter(tc => {
      const matchSearch =
        !search ||
        tc.scenarioId.toLowerCase().includes(search.toLowerCase()) ||
        tc.testCaseId.toLowerCase().includes(search.toLowerCase()) ||
        tc.scenario.toLowerCase().includes(search.toLowerCase()) ||
        tc.step.toLowerCase().includes(search.toLowerCase()) ||
        tc.expectedResult.toLowerCase().includes(search.toLowerCase()) ||
        (tc.keyFeature && tc.keyFeature.toLowerCase().includes(search.toLowerCase()));

      const matchScenario = scenarioFilter === 'ALL' || tc.scenarioId === scenarioFilter;
      const matchType = typeFilter === 'ALL' || tc.testType === typeFilter;
      const matchStatus = statusFilter === 'ALL' || tc.status === statusFilter;

      return matchSearch && matchScenario && matchType && matchStatus;
    });
  }, [testCases, search, scenarioFilter, typeFilter, statusFilter]);

  // Handle Quick Status Toggle
  const handleToggleStatus = async (tc: ProjectTestCase) => {
    const nextStatusMap: Record<string, 'Passed' | 'Failed' | 'Untested'> = {
      Untested: 'Passed',
      Passed: 'Failed',
      Failed: 'Untested',
      Blocker: 'Untested',
    };
    const nextStatus = nextStatusMap[tc.status] || 'Passed';
    await updateMutation.mutateAsync({
      id: tc.id,
      data: { status: nextStatus },
    });
  };

  // Generate Handlers
  const handleGenerateSIT = () => {
    if (testCases.length === 0) return;
    setIsGeneratingSIT(true);
    try {
      downloadSITExcel(testCases, {
        projectName,
        sprintName: currentSprint,
        crqNumber: currentCrq,
      });
    } catch (err) {
      console.error('Failed to generate SIT Excel:', err);
    } finally {
      setIsGeneratingSIT(false);
    }
  };

  const handleGenerateUT = async () => {
    if (testCases.length === 0) return;
    setIsGeneratingUT(true);
    try {
      await downloadUTDocx(testCases, {
        projectName,
        sprintName: currentSprint,
        crqNumber: currentCrq,
      });
    } catch (err) {
      console.error('Failed to generate UT Word:', err);
    } finally {
      setIsGeneratingUT(false);
    }
  };

  const handleDownloadTemplateSRS = () => {
    const link = document.createElement('a');
    link.href = `${import.meta.env.BASE_URL}templates/TSEL%20-%20Template%20SRS.docx`;
    link.download = 'TSEL - Template SRS.docx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSaveTestCase = async (data: CreateProjectTestCasePayload | UpdateProjectTestCasePayload) => {
    if (editingCase) {
      await updateMutation.mutateAsync({ id: editingCase.id, data });
    } else {
      await createMutation.mutateAsync(data as CreateProjectTestCasePayload);
    }
    setEditingCase(null);
  };

  return (
    <div className="space-y-6">
      {/* Header and Generate Action Buttons */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5 bg-white dark:bg-gray-800 p-5 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            {currentSprint && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                {currentSprint}
              </span>
            )}
            {currentCrq && (
              <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                ({currentCrq})
              </span>
            )}
            {!currentSprint && !currentCrq && (
              <span className="text-xs text-gray-400 dark:text-gray-500 italic">
                (Penamaan Sprint & CRQ belum diatur)
              </span>
            )}
            <button
              type="button"
              onClick={handleOpenEditMeta}
              className="p-1 rounded-md text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-750 transition-colors cursor-pointer"
              title="Edit atau Hapus Penamaan Sprint & CRQ"
            >
              <Edit className="w-3.5 h-3.5" />
            </button>
          </div>
          <h2 className="text-lg font-bold text-gray-900 dark:text-white mt-1 flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            Test Cases & Dokumen Generator (SIT & UT)
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Kelola test cases hasil SRS di web, edit langkah/hasil uji, dan unduh dokumen SIT (.xlsx) & UT (.docx) kapan saja
          </p>
        </div>

        {/* Action Buttons Toolbar: 3 buttons on top row, Generate SIT & UT below */}
        <div className="flex flex-col items-start xl:items-end gap-2.5 shrink-0">
          {/* Row 1: 3 Buttons Sejajar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplateSRS}
              className="px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              title="Download file template dokumen SRS Word (.docx) resmi"
            >
              <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Download Template SRS</span>
            </button>

            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="px-3.5 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import / Sync SRS</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingCase(null);
                setIsEditModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah TC Manual</span>
            </button>
          </div>

          {/* Row 2: Generate SIT dibuat di bawah di sebelahnya Generate UT */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={totalCount === 0 || isGeneratingSIT}
              onClick={handleGenerateSIT}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-sm disabled:opacity-50 transition-all hover:scale-102 cursor-pointer"
              title="Download file SIT Excel (.xlsx) dengan Cover, Summary, dan Test Cases"
            >
              {isGeneratingSIT ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-4 h-4" />
              )}
              <span>Generate SIT (.xlsx)</span>
            </button>

            <button
              type="button"
              disabled={totalCount === 0 || isGeneratingUT}
              onClick={handleGenerateUT}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-sm disabled:opacity-50 transition-all hover:scale-102 cursor-pointer"
              title="Download file UT Word (.docx) lengkap dengan Cover, Approvals, dan Mockup UI"
            >
              {isGeneratingUT ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
              <span>Generate UT (.docx)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-xs">
          <div className="text-xs text-gray-500 font-medium">Total Test Cases</div>
          <div className="text-xl font-bold text-gray-900 dark:text-white mt-0.5">{totalCount}</div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-gray-800 border border-green-200 dark:border-green-900/40 shadow-xs">
          <div className="text-xs text-green-600 dark:text-green-400 font-medium flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Passed
          </div>
          <div className="text-xl font-bold text-green-700 dark:text-green-400 mt-0.5">{passedCount}</div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-gray-800 border border-red-200 dark:border-red-900/40 shadow-xs">
          <div className="text-xs text-red-600 dark:text-red-400 font-medium flex items-center gap-1">
            <XCircle className="w-3.5 h-3.5" /> Failed
          </div>
          <div className="text-xl font-bold text-red-700 dark:text-red-400 mt-0.5">{failedCount}</div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-xs">
          <div className="text-xs text-gray-500 font-medium flex items-center gap-1">
            <HelpCircle className="w-3.5 h-3.5" /> Untested
          </div>
          <div className="text-xl font-bold text-gray-600 dark:text-gray-300 mt-0.5">{untestedCount}</div>
        </div>

        <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 shadow-xs">
          <div className="text-xs text-blue-700 dark:text-blue-300 font-medium">Pass Percentage</div>
          <div className="text-xl font-bold text-blue-700 dark:text-blue-300 mt-0.5">{passPct}%</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Cari UC ID, TC ID, skenario, langkah..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Scenario Filter */}
          <select
            value={scenarioFilter}
            onChange={e => setScenarioFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          >
            <option value="ALL">Semua Use Cases</option>
            {scenarioOptions.map(sc => (
              <option key={sc} value={sc}>
                {sc}
              </option>
            ))}
          </select>

          {/* Type Filter */}
          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          >
            <option value="ALL">Semua Tipe</option>
            <option value="Positive">Positive Only</option>
            <option value="Negative">Negative Only</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          >
            <option value="ALL">Semua Status</option>
            <option value="Untested">Untested</option>
            <option value="Passed">Passed</option>
            <option value="Failed">Failed</option>
            <option value="Blocker">Blocker</option>
          </select>

          {totalCount > 0 && (
            <button
              type="button"
              onClick={() => setIsDeleteAllOpen(true)}
              className="px-2.5 py-1.5 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors"
              title="Reset semua test cases proyek ini"
            >
              Hapus Semua
            </button>
          )}
        </div>
      </div>

      {/* Main Table */}
      {isLoading ? (
        <div className="p-12 text-center text-sm text-gray-400">Memuat Test Cases...</div>
      ) : totalCount === 0 ? (
        <div className="p-12 text-center border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-2xl bg-white/50 dark:bg-gray-850/50">
          <FileSpreadsheet className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300">Belum ada Test Cases untuk Proyek Ini</h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 max-w-md mx-auto mt-1 mb-4">
            Import dokumen SRS (.docx) untuk mengekstrak skenario pengujian secara otomatis, atau tambahkan secara manual.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleDownloadTemplateSRS}
              className="px-4 py-2 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
              title="Download format dokumen SRS Word (.docx) resmi"
            >
              <Download className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Download Template SRS (.docx)
            </button>
            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <Upload className="w-4 h-4" />
              Import Dokumen SRS
            </button>
          </div>
        </div>
      ) : (
        <div className="border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden bg-white dark:bg-gray-800 shadow-xs flex flex-col h-[600px]">
          <div className="overflow-auto flex-1 relative">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 shadow-xs">
                <tr className="bg-gray-50 dark:bg-gray-750 text-gray-600 dark:text-gray-300 font-semibold border-b border-gray-200 dark:border-gray-700">
                  <th className="py-3 px-3 w-20 bg-gray-50 dark:bg-gray-750">UC ID</th>
                  <th className="py-3 px-3 w-20 bg-gray-50 dark:bg-gray-750">TC ID</th>
                  <th className="py-3 px-3 w-24 bg-gray-50 dark:bg-gray-750">Type</th>
                  <th className="py-3 px-4 min-w-[200px] bg-gray-50 dark:bg-gray-750">Scenario</th>
                  <th className="py-3 px-4 min-w-[280px] bg-gray-50 dark:bg-gray-750">Steps</th>
                  <th className="py-3 px-4 min-w-[260px] bg-gray-50 dark:bg-gray-750">Expected Result</th>
                  <th className="py-3 px-3 w-28 text-center bg-gray-50 dark:bg-gray-750">Status</th>
                  <th className="py-3 px-3 w-20 text-center bg-gray-50 dark:bg-gray-750">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                {filteredCases.map(tc => (
                  <tr
                    key={tc.id}
                    className="hover:bg-blue-50/30 dark:hover:bg-blue-900/10 transition-colors group"
                  >
                    <td className="py-3 px-3 font-bold text-gray-900 dark:text-white align-top">
                      {tc.scenarioId}
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-blue-600 dark:text-blue-400 align-top">
                      {tc.testCaseId}
                    </td>
                    <td className="py-3 px-3 align-top">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          tc.testType === 'Positive'
                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                            : 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300'
                        }`}
                      >
                        {tc.testType}
                      </span>
                    </td>
                    <td className="py-3 px-4 align-top">
                      <div className="font-semibold text-gray-900 dark:text-white">{tc.scenario}</div>
                      {tc.keyFeature && tc.keyFeature !== tc.scenarioId && (
                        <div className="text-[11px] text-gray-500 mt-0.5">{tc.keyFeature}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 align-top whitespace-pre-wrap font-mono text-[11px] text-gray-600 dark:text-gray-300 leading-relaxed">
                      {tc.step}
                    </td>
                    <td className="py-3 px-4 align-top whitespace-pre-wrap text-[11px] text-gray-600 dark:text-gray-300 leading-relaxed">
                      {tc.expectedResult}
                    </td>
                    <td className="py-3 px-3 align-top text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(tc)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all hover:scale-105 ${
                          tc.status === 'Passed'
                            ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300 hover:bg-green-200'
                            : tc.status === 'Failed'
                            ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 hover:bg-red-200'
                            : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200'
                        }`}
                        title="Klik untuk ubah status cepat (Passed / Failed / Untested)"
                      >
                        {tc.status || 'Untested'}
                      </button>
                    </td>
                    <td className="py-3 px-3 align-top text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCase(tc);
                            setIsEditModalOpen(true);
                          }}
                          className="p-1 rounded text-gray-400 hover:text-blue-600 hover:bg-gray-100 dark:hover:bg-gray-700"
                          title="Edit Test Case"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingId(tc.id)}
                          className="p-1 rounded text-gray-400 hover:text-red-600 hover:bg-gray-100 dark:hover:bg-gray-700"
                          title="Hapus Test Case"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-3 bg-gray-50 dark:bg-gray-750 border-t border-gray-200 dark:border-gray-700 text-xs text-gray-500 flex items-center justify-between shrink-0">
            <span>
              Menampilkan {filteredCases.length} dari {totalCount} test cases
            </span>
            <span>
              Tip: Klik pada badge status untuk mengganti Passed / Failed secara instan
            </span>
          </div>
        </div>
      )}

      {/* Import SRS Modal */}
      <ImportSRSModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        projectId={projectId}
        defaultSprintName={currentSprint || undefined}
        defaultCrq={currentCrq || undefined}
        onSuccess={() => {
          localStorage.removeItem(`pm_tc_sprint_${projectId}`);
          localStorage.removeItem(`pm_tc_crq_${projectId}`);
          setCustomSprint(null);
          setCustomCrq(null);
          refetch();
        }}
      />

      {/* Edit Test Case Modal */}
      <EditTestCaseModal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setEditingCase(null);
        }}
        onSubmit={handleSaveTestCase}
        projectId={projectId}
        initialData={editingCase}
        isLoading={createMutation.isPending || updateMutation.isPending}
      />

      {/* Delete Single Test Case Confirmation */}
      <ConfirmDialog
        isOpen={!!deletingId}
        title="Hapus Test Case"
        message="Apakah Anda yakin ingin menghapus test case ini? Tindakan ini tidak dapat dibatalkan."
        confirmText="Hapus"
        variant="danger"
        isLoading={deleteMutation.isPending}
        onConfirm={async () => {
          if (deletingId) {
            await deleteMutation.mutateAsync(deletingId);
            setDeletingId(null);
          }
        }}
        onClose={() => setDeletingId(null)}
      />

      {/* Delete All Confirmation */}
      <ConfirmDialog
        isOpen={isDeleteAllOpen}
        title="Hapus Semua Test Cases"
        message="Peringatan: Semua data test case untuk proyek ini akan dihapus dari database. Lanjutkan?"
        confirmText="Hapus Semua"
        variant="danger"
        isLoading={deleteAllMutation.isPending}
        onConfirm={async () => {
          await deleteAllMutation.mutateAsync();
          setIsDeleteAllOpen(false);
        }}
        onClose={() => setIsDeleteAllOpen(false)}
      />

      {/* Modal Edit / Hapus Penamaan Sprint & CRQ */}
      {isEditMetaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-md p-6 shadow-2xl border border-gray-100 dark:border-gray-800 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-800 pb-3">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Edit className="w-4 h-4 text-blue-600" />
                Edit / Hapus Penamaan Sprint & CRQ
              </h3>
              <button
                type="button"
                onClick={() => setIsEditMetaModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-gray-500 dark:text-gray-400">
              Ubah atau hapus penamaan sprint dan nomor CRQ untuk test cases dan dokumen SIT/UT project ini.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                  Nama Sprint
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Sprint 1 / Moana Sprint 5"
                  value={metaSprintInput}
                  onChange={e => setMetaSprintInput(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                  Nomor CRQ
                </label>
                <input
                  type="text"
                  placeholder="Contoh: CRQ-ODC-001"
                  value={metaCrqInput}
                  onChange={e => setMetaCrqInput(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-200 dark:border-gray-800">
              <button
                type="button"
                disabled={isSavingMeta}
                onClick={handleClearSprintCrq}
                className="px-3 py-1.5 text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors cursor-pointer"
                title="Hapus penamaan Sprint dan CRQ"
              >
                Hapus Penamaan
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditMetaModalOpen(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isSavingMeta}
                  onClick={handleSaveSprintCrq}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  {isSavingMeta ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  Simpan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
