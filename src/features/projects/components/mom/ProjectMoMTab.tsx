import { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Calendar,
  Clock,
  MapPin,
  Users,
  CheckCircle2,
  Image as ImageIcon,
  Edit,
  Trash2,
  Copy,
  Check,
  FileText,
} from 'lucide-react';
import {
  useGetProjectMoMs,
  useCreateProjectMoM,
  useUpdateProjectMoM,
  useDeleteProjectMoM,
} from '@/modules/projects/hooks/useProjectMoMs';
import type { ProjectMoM, CreateProjectMoMPayload, UpdateProjectMoMPayload } from '@/modules/projects/types';
import { MoMFormModal } from './MoMFormModal';
import { MoMDetailModal } from './MoMDetailModal';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';

interface ProjectMoMTabProps {
  projectId: string;
}

export function ProjectMoMTab({ projectId }: ProjectMoMTabProps) {
  const { data: moms = [], isLoading } = useGetProjectMoMs(projectId);
  const createMutation = useCreateProjectMoM(projectId);
  const updateMutation = useUpdateProjectMoM(projectId);
  const deleteMutation = useDeleteProjectMoM(projectId);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modal states
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingMoM, setEditingMoM] = useState<ProjectMoM | null>(null);
  const [viewingMoM, setViewingMoM] = useState<ProjectMoM | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Filtered MoM list
  const filteredMoMs = useMemo(() => {
    return moms.filter(m => {
      const matchSearch =
        !search ||
        m.title.toLowerCase().includes(search.toLowerCase()) ||
        (m.summary && m.summary.toLowerCase().includes(search.toLowerCase())) ||
        m.items.some(it => it.content.toLowerCase().includes(search.toLowerCase()) || (it.topic && it.topic.toLowerCase().includes(search.toLowerCase())));

      const matchStatus = statusFilter === 'ALL' || m.status === statusFilter;

      return matchSearch && matchStatus;
    });
  }, [moms, search, statusFilter]);

  const handleCreateOrUpdate = async (data: CreateProjectMoMPayload | UpdateProjectMoMPayload) => {
    if (editingMoM) {
      await updateMutation.mutateAsync({ id: editingMoM.id, data });
    } else {
      await createMutation.mutateAsync(data as CreateProjectMoMPayload);
    }
    setEditingMoM(null);
  };

  const handleQuickCopy = (mom: ProjectMoM, e: React.MouseEvent) => {
    e.stopPropagation();
    const attendees = mom.participants.filter(p => p.attendanceStatus === 'ATTENDED');
    const actionItems = mom.items.filter(it => it.type === 'ACTION_ITEM');

    let text = `📋 *MoM: ${mom.title}*\n`;
    text += `📅 ${new Date(mom.meetingDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}\n`;
    text += `👥 Peserta: ${attendees.map(p => p.name).join(', ')}\n`;
    if (actionItems.length > 0) {
      text += `\n🎯 *Action Items:*\n`;
      actionItems.forEach((act, idx) => {
        text += `${idx + 1}. ${act.content} (PIC: ${act.pic || '-'} | Due: ${act.dueDate || '-'})\n`;
      });
    }

    navigator.clipboard.writeText(text);
    setCopiedId(mom.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header & Action Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" />
            Minutes of Meeting (MoM)
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Catat notulensi rapat, daftar peserta hadir, poin keputusan, action items, dan capture meeting
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setEditingMoM(null);
              setIsFormModalOpen(true);
            }}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-md transition-all hover:scale-102"
          >
            <Plus className="w-4 h-4" />
            Catat MoM Baru
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Cari judul, topik, isi pembahasan..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="text-xs px-3 py-1.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none"
          >
            <option value="ALL">Semua Status</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
          </select>

          <span className="text-xs text-gray-500 dark:text-gray-400 pl-2">
            Total: <strong>{filteredMoMs.length}</strong> MoM
          </span>
        </div>
      </div>

      {/* Content Area */}
      {isLoading ? (
        <div className="p-12 text-center text-sm text-gray-400">Memuat data Minutes of Meeting...</div>
      ) : filteredMoMs.length === 0 ? (
        <div className="p-12 text-center border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-2xl bg-white/50 dark:bg-gray-850/50">
          <Calendar className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300">Belum ada Notulensi Rapat (MoM)</h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 max-w-md mx-auto mt-1 mb-4">
            Catat hasil rapat koordinasi sprint, review requirement dengan Telkomsel, dan tindak lanjut action items.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingMoM(null);
              setIsFormModalOpen(true);
            }}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Buat Notulensi Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredMoMs.map(mom => {
            const meetingDate = new Date(mom.meetingDate);
            const dateStr = meetingDate.toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });
            const timeStr = meetingDate.toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
            });

            const attendeesCount = mom.participants.filter(p => p.attendanceStatus === 'ATTENDED').length;
            const actionItems = mom.items.filter(it => it.type === 'ACTION_ITEM');
            const openActions = actionItems.filter(it => it.status !== 'RESOLVED');
            const capturesCount = mom.attachments.length;

            return (
              <div
                key={mom.id}
                onClick={() => setViewingMoM(mom)}
                className="group relative p-5 rounded-2xl border border-gray-200 dark:border-gray-700/80 bg-white dark:bg-gray-800 hover:border-blue-500/50 dark:hover:border-blue-500/40 hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  {/* Top Bar: Date & Status */}
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                      <span>{dateStr}</span>
                      <span className="text-gray-300 dark:text-gray-600">•</span>
                      <Clock className="w-3.5 h-3.5 text-gray-400" />
                      <span>{timeStr} WIB</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          mom.status === 'PUBLISHED'
                            ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
                            : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300'
                        }`}
                      >
                        {mom.status}
                      </span>
                    </div>
                  </div>

                  {/* Title & Summary */}
                  <h3 className="text-base font-bold text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-1">
                    {mom.title}
                  </h3>
                  {mom.summary && (
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 line-clamp-2 leading-relaxed">
                      {mom.summary}
                    </p>
                  )}

                  {/* Badges / Metrics */}
                  <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-gray-100 dark:border-gray-700/60 text-xs">
                    <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-750 text-gray-700 dark:text-gray-300 text-[11px] font-medium">
                      <Users className="w-3.5 h-3.5 text-blue-500" />
                      {attendeesCount} Peserta
                    </span>

                    {actionItems.length > 0 && (
                      <span
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium ${
                          openActions.length > 0
                            ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'
                            : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {actionItems.length} Action Items {openActions.length > 0 ? `(${openActions.length} Open)` : '(Done)'}
                      </span>
                    )}

                    {capturesCount > 0 && (
                      <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-[11px] font-medium">
                        <ImageIcon className="w-3.5 h-3.5" />
                        Screen Capture
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Action Buttons Footer */}
                <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-gray-100 dark:border-gray-700/60">
                  <div className="flex items-center gap-1 text-[11px] text-gray-400">
                    {mom.location ? (
                      <span className="truncate max-w-[140px] flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {mom.location}
                      </span>
                    ) : (
                      <span>Rapat Koordinasi</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={e => handleQuickCopy(mom, e)}
                      className="p-1.5 rounded-lg text-gray-500 hover:text-blue-600 hover:bg-gray-100 dark:hover:bg-gray-700"
                      title="Salin ringkasan ke clipboard"
                    >
                      {copiedId === mom.id ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMoM(mom);
                        setIsFormModalOpen(true);
                      }}
                      className="p-1.5 rounded-lg text-gray-500 hover:text-blue-600 hover:bg-gray-100 dark:hover:bg-gray-700"
                      title="Edit MoM"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingId(mom.id)}
                      className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-gray-100 dark:hover:bg-gray-700"
                      title="Hapus MoM"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <MoMFormModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setEditingMoM(null);
        }}
        onSubmit={handleCreateOrUpdate}
        projectId={projectId}
        initialData={editingMoM}
        isLoading={createMutation.isPending || updateMutation.isPending}
      />

      {/* Detail / Reader Modal */}
      <MoMDetailModal
        isOpen={!!viewingMoM}
        onClose={() => setViewingMoM(null)}
        mom={viewingMoM}
        onEdit={m => {
          setViewingMoM(null);
          setEditingMoM(m);
          setIsFormModalOpen(true);
        }}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deletingId}
        title="Hapus Minutes of Meeting"
        message="Apakah Anda yakin ingin menghapus catatan MoM ini? Tindakan ini tidak dapat dibatalkan."
        confirmText="Hapus MoM"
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
    </div>
  );
}
