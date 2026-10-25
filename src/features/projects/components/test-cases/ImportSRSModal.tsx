import { useState, useRef } from 'react';
import { Upload, FileText, CheckCircle2, AlertCircle, X, Sparkles, Loader2, Download } from 'lucide-react';
import { parseSRSDocx, type ParsedSRSResult } from '@/shared/lib/doc-generator/srsParser';
import { useBulkSaveProjectTestCases } from '@/modules/projects/hooks/useProjectTestCases';

interface ImportSRSModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  defaultSprintName?: string;
  defaultCrq?: string;
  onSuccess?: (result: ParsedSRSResult) => void;
}

export function ImportSRSModal({
  isOpen,
  onClose,
  projectId,
  defaultSprintName = 'Sprint 1',
  defaultCrq = 'CRQ-ODC-001',
  onSuccess,
}: ImportSRSModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bulkSaveMutation = useBulkSaveProjectTestCases(projectId);

  const [sprintName, setSprintName] = useState(defaultSprintName);
  const [crqNumber, setCrqNumber] = useState(defaultCrq);
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [isParsing, setIsParsing] = useState(false);
  const [parsedResult, setParsedResult] = useState<ParsedSRSResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileSelect = async (file: File) => {
    if (!file.name.endsWith('.docx')) {
      setErrorMsg('Format file harus berformat Microsoft Word (.docx)');
      return;
    }
    setErrorMsg(null);
    setSelectedFile(file);
    setIsParsing(true);

    try {
      const res = await parseSRSDocx(file, projectId, sprintName, crqNumber);
      setParsedResult(res);
      if (res.sprintName) {
        setSprintName(res.sprintName);
      }
      if (res.crqNumber) {
        setCrqNumber(res.crqNumber);
      }
    } catch (err: unknown) {
      console.error('Failed to parse SRS:', err);
      const msg = err instanceof Error ? err.message : 'Gagal membaca dokumen SRS Word.';
      setErrorMsg(msg);
    } finally {
      setIsParsing(false);
    }
  };

  const handleDownloadTemplate = (e: React.MouseEvent) => {
    e.stopPropagation();
    const link = document.createElement('a');
    link.href = `${import.meta.env.BASE_URL}templates/TSEL%20-%20Template%20SRS.docx`;
    link.download = 'TSEL - Template SRS.docx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSaveToDatabase = async () => {
    if (!parsedResult || parsedResult.allTestCases.length === 0) return;

    try {
      // Ensure sprintName & crqNumber from inputs are applied
      const updatedCases = parsedResult.allTestCases.map(tc => ({
        ...tc,
        sprintName: sprintName || tc.sprintName,
        crqNumber: crqNumber || tc.crqNumber,
      }));

      await bulkSaveMutation.mutateAsync({
        cases: updatedCases,
        replaceExisting,
      });

      if (onSuccess) {
        onSuccess(parsedResult);
      }
      onClose();
    } catch (err: unknown) {
      console.error('Failed to save test cases to database:', err);
      let msg = 'Gagal menyimpan test cases ke database.';
      if (err instanceof Error) {
        msg = err.message;
      } else if (typeof err === 'object' && err !== null) {
        const errorObj = err as { message?: string; details?: string; hint?: string };
        const parts = [errorObj.message, errorObj.details, errorObj.hint].filter(Boolean);
        if (parts.length > 0) {
          msg = parts.join(' - ');
        }
      }
      setErrorMsg(msg);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl border border-gray-100 dark:border-gray-800">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-800">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-600" />
              Import Dokumen SRS (Software Requirements Specification)
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Ekstrak otomatis Use Cases dan skenario Positive/Negative test cases langsung ke database proyek
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <div>{errorMsg}</div>
            </div>
          )}

          {/* Metadata Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                Nama Sprint
              </label>
              <input
                type="text"
                placeholder="Contoh: Moana Sprint 5 / CSA Sprint 1"
                value={sprintName}
                onChange={e => setSprintName(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                Nomor CRQ / Requirement ID
              </label>
              <input
                type="text"
                placeholder="Contoh: CRQ-ODC-001"
                value={crqNumber}
                onChange={e => setCrqNumber(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* File Upload Dropzone Header with Download Template */}
          <div className="flex items-center justify-between text-xs px-1">
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
              File Dokumen SRS (.docx)
            </label>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline flex items-center gap-1 font-medium text-xs transition-colors"
              title="Unduh file template dokumen SRS resmi"
            >
              <Download className="w-3.5 h-3.5" />
              Download Template SRS (.docx)
            </button>
          </div>

          {/* File Upload Dropzone */}
          <div
            onDragOver={e => e.preventDefault()}
            onDrop={e => {
              e.preventDefault();
              if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                handleFileSelect(e.dataTransfer.files[0]);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-blue-500 rounded-2xl p-6 text-center cursor-pointer bg-gray-50/50 dark:bg-gray-800/40 hover:bg-blue-50/20 transition-all group"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx"
              className="hidden"
              onChange={e => {
                if (e.target.files && e.target.files[0]) {
                  handleFileSelect(e.target.files[0]);
                }
              }}
            />
            <div className="flex flex-col items-center justify-center gap-2">
              <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform">
                {isParsing ? <Loader2 className="w-6 h-6 animate-spin" /> : <Upload className="w-6 h-6" />}
              </div>
              <div className="text-sm font-semibold text-gray-900 dark:text-white">
                {selectedFile ? selectedFile.name : 'Pilih file SRS Word (.docx)'}
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Drag and drop file Word Software Requirements Specification (format Telkomsel ODC)
              </p>
            </div>
          </div>

          {/* Parsing Results Summary */}
          {parsedResult && (
            <div className="p-4 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/50 space-y-3">
              <div className="flex items-center gap-2 text-green-800 dark:text-green-300 font-bold text-xs uppercase tracking-wider">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
                Dokumen Berhasil Diparsing!
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="p-2.5 rounded-lg bg-white dark:bg-gray-800 border border-green-100 dark:border-green-900/30">
                  <div className="text-lg font-bold text-gray-900 dark:text-white">{parsedResult.useCases.length}</div>
                  <div className="text-[10px] text-gray-500">Use Cases</div>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-gray-800 border border-green-100 dark:border-green-900/30">
                  <div className="text-lg font-bold text-blue-600 dark:text-blue-400">
                    {parsedResult.allTestCases.filter(t => t.testType === 'Positive').length}
                  </div>
                  <div className="text-[10px] text-gray-500">Positive TC</div>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-gray-800 border border-green-100 dark:border-green-900/30">
                  <div className="text-lg font-bold text-purple-600 dark:text-purple-400">
                    {parsedResult.allTestCases.filter(t => t.testType === 'Negative').length}
                  </div>
                  <div className="text-[10px] text-gray-500">Negative TC</div>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-gray-800 border border-green-100 dark:border-green-900/30">
                  <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    {parsedResult.allTestCases.length}
                  </div>
                  <div className="text-[10px] text-gray-500">Total TC Terbuat</div>
                </div>
              </div>

              {/* Replace existing checkbox */}
              <div className="flex items-center gap-2 pt-2 text-xs text-gray-700 dark:text-gray-300">
                <input
                  type="checkbox"
                  id="replaceExisting"
                  checked={replaceExisting}
                  onChange={e => setReplaceExisting(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="replaceExisting" className="cursor-pointer">
                  Timpa (replace) test cases yang sudah ada untuk proyek ini
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!parsedResult || bulkSaveMutation.isPending}
            onClick={handleSaveToDatabase}
            className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md disabled:opacity-50 flex items-center gap-2"
          >
            {bulkSaveMutation.isPending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Menyimpan ke Database...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                Simpan & Tampilkan Test Cases
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
