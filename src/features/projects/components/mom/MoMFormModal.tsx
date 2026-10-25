/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from 'react';
import { X, Plus, Trash2, Calendar, MapPin, Link as LinkIcon, Users, CheckSquare, MessageSquare, AlertCircle } from 'lucide-react';
import type {
  ProjectMoM,
  CreateProjectMoMPayload,
  UpdateProjectMoMPayload,
  MoMParticipant,
  MoMItem,
  MoMAttachment,
} from '@/modules/projects/types';
import { useGetProjectMembers } from '@/modules/projects/hooks/useProjects';
import { MeetingCaptureUpload } from './MeetingCaptureUpload';

interface MoMFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateProjectMoMPayload | UpdateProjectMoMPayload) => Promise<void>;
  projectId: string;
  initialData?: ProjectMoM | null;
  isLoading?: boolean;
}

export function MoMFormModal({
  isOpen,
  onClose,
  onSubmit,
  projectId,
  initialData,
  isLoading = false,
}: MoMFormModalProps) {
  const { data: projectMembers = [] } = useGetProjectMembers(projectId);

  const [title, setTitle] = useState('');
  const [meetingDate, setMeetingDate] = useState('');
  const [location, setLocation] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [summary, setSummary] = useState('');
  const [status, setStatus] = useState<'DRAFT' | 'PUBLISHED'>('PUBLISHED');
  const [participants, setParticipants] = useState<MoMParticipant[]>([]);
  const [items, setItems] = useState<MoMItem[]>([]);
  const [attachments, setAttachments] = useState<MoMAttachment[]>([]);
  const [activeTab, setActiveTab] = useState<'info' | 'items' | 'captures'>('info');

  // External participant form inputs
  const [newExtName, setNewExtName] = useState('');
  const [newExtOrg, setNewExtOrg] = useState('');
  const [newExtRole, setNewExtRole] = useState('');

  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title || '');
      // Format meetingDate to YYYY-MM-DDTHH:mm for datetime-local input
      if (initialData.meetingDate) {
        const d = new Date(initialData.meetingDate);
        const pad = (n: number) => String(n).padStart(2, '0');
        const formatted = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
        setMeetingDate(formatted);
      } else {
        setMeetingDate('');
      }
      setLocation(initialData.location || '');
      setMeetingLink(initialData.meetingLink || '');
      setSummary(initialData.summary || '');
      setStatus(initialData.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED');
      setParticipants(initialData.participants || []);
      setItems(initialData.items || []);
      setAttachments(initialData.attachments || []);
    } else {
      // New MoM defaults
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const formatted = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
      
      setTitle('');
      setMeetingDate(formatted);
      setLocation('');
      setMeetingLink('');
      setSummary('');
      setStatus('PUBLISHED');
      setAttachments([]);

      // Prepopulate participants from project members
      const initialParticipants: MoMParticipant[] = projectMembers.map(pm => ({
        name: pm.user?.fullName || 'Member',
        email: pm.user?.email || undefined,
        organization: 'Internal',
        role: pm.role?.name || 'Member',
        isExternal: false,
        attendanceStatus: 'ATTENDED',
      }));
      setParticipants(initialParticipants);

      // Prepopulate standard items structure
      setItems([
        {
          id: `item_${Date.now()}_1`,
          type: 'DISCUSSION',
          topic: 'Agenda Utama',
          content: '',
          status: 'OPEN',
        },
      ]);
    }
  }, [initialData, isOpen, projectMembers]);

  if (!isOpen) return null;

  const handleAddExternalParticipant = () => {
    if (!newExtName.trim()) return;
    setParticipants([
      ...participants,
      {
        name: newExtName.trim(),
        organization: newExtOrg.trim() || 'Telkomsel',
        role: newExtRole.trim() || 'Stakeholder',
        isExternal: true,
        attendanceStatus: 'ATTENDED',
      },
    ]);
    setNewExtName('');
    setNewExtOrg('');
    setNewExtRole('');
  };

  const handleRemoveParticipant = (index: number) => {
    setParticipants(participants.filter((_, i) => i !== index));
  };

  const handleToggleAttendance = (index: number) => {
    setParticipants(
      participants.map((p, i) =>
        i === index
          ? {
              ...p,
              attendanceStatus: p.attendanceStatus === 'ATTENDED' ? 'ABSENT' : 'ATTENDED',
            }
          : p
      )
    );
  };

  const handleAddItem = (type: 'DISCUSSION' | 'DECISION' | 'ACTION_ITEM') => {
    setItems([
      ...items,
      {
        id: `item_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        type,
        topic: type === 'ACTION_ITEM' ? 'Tindak Lanjut' : type === 'DECISION' ? 'Keputusan' : 'Pembahasan',
        content: '',
        pic: '',
        dueDate: '',
        status: 'OPEN',
      },
    ]);
  };

  const handleUpdateItem = (id: string, updates: Partial<MoMItem>) => {
    setItems(items.map(it => (it.id === id ? { ...it, ...updates } : it)));
  };

  const handleRemoveItem = (id: string) => {
    setItems(items.filter(it => it.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !meetingDate) return;

    const payload: CreateProjectMoMPayload = {
      projectId,
      title: title.trim(),
      meetingDate: new Date(meetingDate).toISOString(),
      location: location.trim() || undefined,
      meetingLink: meetingLink.trim() || undefined,
      summary: summary.trim() || undefined,
      status,
      participants,
      items,
      attachments: attachments.slice(0, 1),
    };

    await onSubmit(payload);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl border border-gray-100 dark:border-gray-800">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-800">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-600" />
              {initialData ? 'Edit Minutes of Meeting (MoM)' : 'Catat Minutes of Meeting (MoM) Baru'}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Notulensi rapat terstruktur dengan peserta, poin-poin hasil, dan capture screenshot
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-gray-200 dark:border-gray-800 px-6 gap-6 text-sm font-medium">
          <button
            type="button"
            onClick={() => setActiveTab('info')}
            className={`py-3 border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'info'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400 font-semibold'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
            }`}
          >
            <Users className="w-4 h-4" />
            1. Info & Peserta ({participants.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('items')}
            className={`py-3 border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'items'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400 font-semibold'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            2. Poin-poin MoM ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('captures')}
            className={`py-3 border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'captures'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400 font-semibold'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            3. Tangkapan Layar Meeting ({attachments.length > 0 ? 1 : 0}/1)
          </button>
        </div>

        {/* Modal Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'info' && (
            <div className="space-y-5">
              {/* Meeting Info Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                    Judul / Topik Rapat <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Weekly Sync Sprint 5 ODC & Review Requirement"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    className="w-full text-sm px-3.5 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                    Tanggal & Waktu Rapat <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={meetingDate}
                    onChange={e => setMeetingDate(e.target.value)}
                    className="w-full text-sm px-3.5 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                    Status Dokumen
                  </label>
                  <select
                    value={status}
                    onChange={e => setStatus(e.target.value as 'DRAFT' | 'PUBLISHED')}
                    className="w-full text-sm px-3.5 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="PUBLISHED">Published (Resmi)</option>
                    <option value="DRAFT">Draft</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                    Lokasi / Ruang Rapat
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Contoh: Ruang Meeting Telkomsel Lt 7 / Online"
                      value={location}
                      onChange={e => setLocation(e.target.value)}
                      className="w-full text-sm pl-9 pr-3.5 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                    Link Meeting (Teams / Zoom)
                  </label>
                  <div className="relative">
                    <LinkIcon className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                    <input
                      type="url"
                      placeholder="https://teams.microsoft.com/l/meetup-join/..."
                      value={meetingLink}
                      onChange={e => setMeetingLink(e.target.value)}
                      className="w-full text-sm pl-9 pr-3.5 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
                    Ringkasan Singkat / Agenda
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Tulis ringkasan singkat hasil rapat atau agenda yang dibahas..."
                    value={summary}
                    onChange={e => setSummary(e.target.value)}
                    className="w-full text-sm px-3.5 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              {/* Participants Section */}
              <div className="pt-3 border-t border-gray-200 dark:border-gray-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">Daftar Peserta Hadir (Participants)</h3>
                    <p className="text-xs text-gray-500">Klik status kehadiran atau tambahkan stakeholder eksternal / klien</p>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 font-medium">
                    {participants.filter(p => p.attendanceStatus === 'ATTENDED').length} Hadir dari {participants.length}
                  </span>
                </div>

                {/* Participant badges / list */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1">
                  {participants.map((p, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/40 text-xs"
                    >
                      <div className="flex-1 min-w-0 pr-2">
                        <div className="font-semibold text-gray-900 dark:text-white truncate">{p.name}</div>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                          {p.organization ? `${p.organization} • ` : ''}{p.role || 'Member'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleAttendance(idx)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                            p.attendanceStatus === 'ATTENDED'
                              ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                              : 'bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-400'
                          }`}
                        >
                          {p.attendanceStatus === 'ATTENDED' ? 'Hadir' : 'Absen'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveParticipant(idx)}
                          className="p-1 text-gray-400 hover:text-red-500"
                          title="Hapus peserta"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add External Participant */}
                <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-dashed border-gray-300 dark:border-gray-700 space-y-2">
                  <div className="text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-blue-600" />
                    Tambah Peserta Eksternal / Klien Telkomsel
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Nama Lengkap"
                      value={newExtName}
                      onChange={e => setNewExtName(e.target.value)}
                      className="text-xs px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                    />
                    <input
                      type="text"
                      placeholder="Instansi (misal: Telkomsel)"
                      value={newExtOrg}
                      onChange={e => setNewExtOrg(e.target.value)}
                      className="text-xs px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                    />
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder="Jabatan (misal: PO / IC Lead)"
                        value={newExtRole}
                        onChange={e => setNewExtRole(e.target.value)}
                        className="flex-1 text-xs px-2.5 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={handleAddExternalParticipant}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 shrink-0"
                      >
                        Tambah
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'items' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">Poin-Poin Hasil Rapat</h3>
                  <p className="text-xs text-gray-500">Catat topik pembahasan, keputusan yang diambil, dan action items tim</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddItem('DISCUSSION')}
                    className="px-2.5 py-1 rounded-lg border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 text-xs font-medium hover:bg-blue-50 dark:hover:bg-blue-900/20"
                  >
                    + Pembahasan
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddItem('DECISION')}
                    className="px-2.5 py-1 rounded-lg border border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-400 text-xs font-medium hover:bg-purple-50 dark:hover:bg-purple-900/20"
                  >
                    + Keputusan
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddItem('ACTION_ITEM')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 shadow-sm"
                  >
                    + Action Item
                  </button>
                </div>
              </div>

              {items.length === 0 ? (
                <div className="p-8 text-center border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-xl">
                  <AlertCircle className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">Belum ada poin hasil rapat.</p>
                  <p className="text-xs text-gray-400 mt-1">Klik tombol di atas untuk menambah Pembahasan, Keputusan, atau Action Item.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-850 shadow-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-1">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                              item.type === 'ACTION_ITEM'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                                : item.type === 'DECISION'
                                ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300'
                                : 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                            }`}
                          >
                            {item.type === 'ACTION_ITEM' ? 'Action Item' : item.type === 'DECISION' ? 'Keputusan' : 'Pembahasan'}
                          </span>
                          <input
                            type="text"
                            placeholder="Topik / Judul poin"
                            value={item.topic || ''}
                            onChange={e => handleUpdateItem(item.id, { topic: e.target.value })}
                            className="text-xs font-semibold px-2 py-1 rounded border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white flex-1"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          className="p-1 text-gray-400 hover:text-red-500"
                          title="Hapus poin"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <textarea
                        rows={2}
                        placeholder="Deskripsi detail hasil pembahasan / keputusan / instruksi action item..."
                        value={item.content}
                        onChange={e => handleUpdateItem(item.id, { content: e.target.value })}
                        className="w-full text-xs p-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />

                      {/* Extra fields for Action Item */}
                      {item.type === 'ACTION_ITEM' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-gray-100 dark:border-gray-800">
                          <div>
                            <label className="text-[10px] text-gray-500 block mb-0.5">PIC (Penanggung Jawab)</label>
                            <input
                              type="text"
                              placeholder="Nama PIC (misal: Rayo / Edy)"
                              value={item.pic || ''}
                              onChange={e => handleUpdateItem(item.id, { pic: e.target.value })}
                              className="w-full text-xs px-2 py-1 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-gray-500 block mb-0.5">Target Due Date</label>
                            <input
                              type="date"
                              value={item.dueDate || ''}
                              onChange={e => handleUpdateItem(item.id, { dueDate: e.target.value })}
                              className="w-full text-xs px-2 py-1 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-gray-500 block mb-0.5">Status Action</label>
                            <select
                              value={item.status || 'OPEN'}
                              onChange={e => handleUpdateItem(item.id, { status: e.target.value as 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' })}
                              className="w-full text-xs px-2 py-1 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                            >
                              <option value="OPEN">Open</option>
                              <option value="IN_PROGRESS">In Progress</option>
                              <option value="RESOLVED">Resolved / Selesai</option>
                            </select>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'captures' && (
            <div className="space-y-4">
              <MeetingCaptureUpload
                attachments={attachments}
                onChange={setAttachments}
              />
            </div>
          )}

          {/* Form Actions */}
          <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-800">
            <div className="text-xs text-gray-500">
              {participants.length} Peserta • {items.length} Poin MoM • {attachments.length} Captures
            </div>
            <div className="flex items-center gap-3">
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
                {isLoading ? 'Menyimpan...' : initialData ? 'Simpan Perubahan' : 'Terbitkan MoM'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
