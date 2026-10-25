/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from 'react';
import { X, CheckSquare, Save } from 'lucide-react';
import type { ProjectTestCase, CreateProjectTestCasePayload, UpdateProjectTestCasePayload } from '@/modules/projects/types';

interface EditTestCaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateProjectTestCasePayload | UpdateProjectTestCasePayload) => Promise<void>;
  projectId: string;
  initialData?: ProjectTestCase | null;
  isLoading?: boolean;
}

export function EditTestCaseModal({
  isOpen,
  onClose,
  onSubmit,
  projectId,
  initialData,
  isLoading = false,
}: EditTestCaseModalProps) {
  const [scenarioId, setScenarioId] = useState('UC001');
  const [testCaseId, setTestCaseId] = useState('TC001');
  const [keyFeature, setKeyFeature] = useState('');
  const [scenario, setScenario] = useState('');
  const [testType, setTestType] = useState<'Positive' | 'Negative'>('Positive');
  const [role, setRole] = useState('Administrator');
  const [precondition, setPrecondition] = useState('');
  const [step, setStep] = useState('');
  const [expectedResult, setExpectedResult] = useState('');
  const [actualResult, setActualResult] = useState('');
  const [status, setStatus] = useState<'Untested' | 'Passed' | 'Failed' | 'Blocker'>('Untested');

  useEffect(() => {
    if (initialData) {
      setScenarioId(initialData.scenarioId || 'UC001');
      setTestCaseId(initialData.testCaseId || 'TC001');
      setKeyFeature(initialData.keyFeature || '');
      setScenario(initialData.scenario || '');
      setTestType(initialData.testType || 'Positive');
      setRole(initialData.role || 'Administrator');
      setPrecondition(initialData.precondition || '');
      setStep(initialData.step || '');
      setExpectedResult(initialData.expectedResult || '');
      setActualResult(initialData.actualResult || '');
      setStatus(initialData.status || 'Untested');
    } else {
      setScenarioId('UC001');
      setTestCaseId('TC001');
      setKeyFeature('');
      setScenario('');
      setTestType('Positive');
      setRole('Administrator');
      setPrecondition('');
      setStep('1. Open URL\r\n2. Perform action\r\n3. Verify result');
      setExpectedResult('System executes successfully');
      setActualResult('');
      setStatus('Untested');
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scenario.trim() || !step.trim() || !expectedResult.trim()) return;

    const payload: CreateProjectTestCasePayload = {
      projectId,
      scenarioId: scenarioId.trim(),
      testCaseId: testCaseId.trim(),
      keyFeature: keyFeature.trim() || scenarioId.trim(),
      scenario: scenario.trim(),
      testType,
      role: role.trim() || undefined,
      precondition: precondition.trim() || undefined,
      step: step.trim(),
      expectedResult: expectedResult.trim(),
      actualResult: actualResult.trim() || undefined,
      status,
    };

    await onSubmit(payload);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl border border-gray-100 dark:border-gray-800">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-800">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-blue-600" />
              {initialData ? `Edit Test Case (${initialData.testCaseId})` : 'Tambah Test Case Baru'}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Sesuaikan langkah eksekusi, hasil yang diharapkan, peran, dan status pengujian
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Identifiers Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                Scenario ID <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="UC001"
                value={scenarioId}
                onChange={e => setScenarioId(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                Test Case ID <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="TC001"
                value={testCaseId}
                onChange={e => setTestCaseId(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                Test Type
              </label>
              <select
                value={testType}
                onChange={e => setTestType(e.target.value as 'Positive' | 'Negative')}
                className="w-full text-xs px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              >
                <option value="Positive">Positive (Happy Path)</option>
                <option value="Negative">Negative (Error Path)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                Status Uji
              </label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as 'Untested' | 'Passed' | 'Failed' | 'Blocker')}
                className="w-full text-xs px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              >
                <option value="Untested">Untested (Belum Uji)</option>
                <option value="Passed">Passed (Lolos)</option>
                <option value="Failed">Failed (Gagal)</option>
                <option value="Blocker">Blocker</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                Fitur / Use Case Name
              </label>
              <input
                type="text"
                placeholder="Contoh: Login to CSA by Administrator"
                value={keyFeature}
                onChange={e => setKeyFeature(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                Role / Actor
              </label>
              <input
                type="text"
                placeholder="Contoh: Administrator, Operation Admin"
                value={role}
                onChange={e => setRole(e.target.value)}
                className="w-full text-xs px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
              Deskripsi Skenario Uji <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: User can login using valid corporate credentials"
              value={scenario}
              onChange={e => setScenario(e.target.value)}
              className="w-full text-xs px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
              Precondition (Prasyarat)
            </label>
            <input
              type="text"
              placeholder="Contoh: User has a registered account with active role in Role User"
              value={precondition}
              onChange={e => setPrecondition(e.target.value)}
              className="w-full text-xs px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
          </div>

          {/* Steps & Expected Result */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                Langkah Pengujian (Step) <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={5}
                required
                placeholder="1. Open URL\r\n2. Enter credentials\r\n3. Click Login"
                value={step}
                onChange={e => setStep(e.target.value)}
                className="w-full text-xs p-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                Hasil yang Diharapkan (Expected Result) <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={5}
                required
                placeholder="System validates credential and displays Home Page according to role access"
                value={expectedResult}
                onChange={e => setExpectedResult(e.target.value)}
                className="w-full text-xs p-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono leading-relaxed"
              />
            </div>
          </div>

          {/* Actual Result */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
              Hasil Pengujian Aktual (Actual Result)
            </label>
            <textarea
              rows={2}
              placeholder="Catatan hasil pengamatan saat eksekusi pengujian..."
              value={actualResult}
              onChange={e => setActualResult(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md disabled:opacity-50 flex items-center gap-2"
            >
              <Save className="w-3.5 h-3.5" />
              {isLoading ? 'Menyimpan...' : initialData ? 'Simpan Perubahan' : 'Tambah Test Case'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
