import { useState } from 'react';
import {
  X,
  Calendar,
  MapPin,
  Link as LinkIcon,
  Users,
  CheckCircle2,
  Copy,
  Check,
  Edit,
  ExternalLink,
  Clock,
  Sparkles,
  Maximize2
} from 'lucide-react';
import type { ProjectMoM } from '@/modules/projects/types';

interface MoMDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  mom: ProjectMoM | null;
  onEdit?: (mom: ProjectMoM) => void;
}

export function MoMDetailModal({ isOpen, onClose, mom, onEdit }: MoMDetailModalProps) {
  const [copied, setCopied] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  if (!isOpen || !mom) return null;

  const meetingDateFormatted = new Date(mom.meetingDate).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const attendees = mom.participants.filter(p => p.attendanceStatus === 'ATTENDED');
  const absentees = mom.participants.filter(p => p.attendanceStatus === 'ABSENT');

  const discussions = mom.items.filter(it => it.type === 'DISCUSSION');
  const decisions = mom.items.filter(it => it.type === 'DECISION');
  const actionItems = mom.items.filter(it => it.type === 'ACTION_ITEM');

  // Copy structured text to clipboard for WhatsApp / Teams
  const handleCopyText = () => {
    let text = `📋 *MINUTES OF MEETING (MoM)*\n`;
    text += `*Topik:* ${mom.title}\n`;
    text += `*Waktu:* ${meetingDateFormatted}\n`;
    if (mom.location) text += `*Lokasi:* ${mom.location}\n`;
    if (mom.meetingLink) text += `*Link:* ${mom.meetingLink}\n`;
    text += `\n👥 *Peserta Hadir (${attendees.length}):*\n`;
    attendees.forEach(p => {
      text += `• ${p.name}${p.organization ? ` (${p.organization})` : ''}${p.role ? ` - ${p.role}` : ''}\n`;
    });

    if (decisions.length > 0) {
      text += `\n⚖️ *KEPUTUSAN / DECISIONS:*\n`;
      decisions.forEach((d, idx) => {
        text += `${idx + 1}. *${d.topic || 'Keputusan'}:* ${d.content}\n`;
      });
    }

    if (discussions.length > 0) {
      text += `\n💬 *POIN PEMBAHASAN:*\n`;
      discussions.forEach((dis, idx) => {
        text += `${idx + 1}. *${dis.topic || 'Poin'}:* ${dis.content}\n`;
      });
    }

    if (actionItems.length > 0) {
      text += `\n🎯 *ACTION ITEMS & TINDAK LANJUT:*\n`;
      actionItems.forEach((act, idx) => {
        text += `${idx + 1}. ${act.content} (PIC: *${act.pic || '-'}* | Target: *${act.dueDate || '-'}*)\n`;
      });
    }

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
        <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl border border-gray-100 dark:border-gray-800">
          {/* Header */}
          <div className="flex items-start justify-between p-6 border-b border-gray-200 dark:border-gray-800">
            <div className="flex-1 pr-4">
              <div className="flex items-center gap-2 mb-1.5">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    mom.status === 'PUBLISHED'
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
                      : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300'
                  }`}
                >
                  {mom.status}
                </span>
                <span className="text-xs text-gray-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {meetingDateFormatted}
                </span>
              </div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white leading-tight">{mom.title}</h2>
              {(mom.location || mom.meetingLink) && (
                <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-gray-600 dark:text-gray-400">
                  {mom.location && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-gray-400" />
                      {mom.location}
                    </span>
                  )}
                  {mom.meetingLink && (
                    <a
                      href={mom.meetingLink}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <LinkIcon className="w-3.5 h-3.5" />
                      Buka Link Meeting
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyText}
                className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-semibold hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-1.5 shadow-xs"
                title="Salin notulensi rapi untuk WhatsApp/Teams"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5 text-blue-600" />}
                {copied ? 'Tersalin!' : 'Copy MoM'}
              </button>
              {onEdit && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(mom);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 flex items-center gap-1.5 shadow-xs"
                >
                  <Edit className="w-3.5 h-3.5" />
                  Edit
                </button>
              )}
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Quick Summary if available */}
            {mom.summary && (
              <div className="p-3.5 rounded-xl bg-blue-50/50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/40">
                <div className="text-xs font-bold text-blue-900 dark:text-blue-300 flex items-center gap-1.5 mb-1">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  Ringkasan / Agenda
                </div>
                <p className="text-xs text-blue-800 dark:text-blue-200 leading-relaxed whitespace-pre-wrap">
                  {mom.summary}
                </p>
              </div>
            )}

            {/* Participants */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-4 h-4 text-blue-600" />
                Peserta Rapat ({attendees.length} Hadir, {absentees.length} Tidak Hadir)
              </h3>
              <div className="flex flex-wrap gap-2">
                {mom.participants.map((p, idx) => {
                  const isAttended = p.attendanceStatus === 'ATTENDED';
                  return (
                    <div
                      key={idx}
                      className={`px-3 py-1.5 rounded-lg text-xs border flex items-center gap-1.5 ${
                        isAttended
                          ? 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100'
                          : 'border-dashed border-gray-200 dark:border-gray-700 text-gray-400 line-through'
                      }`}
                    >
                      <span className="font-semibold">{p.name}</span>
                      {p.organization && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                          {p.organization}
                        </span>
                      )}
                      {p.role && <span className="text-gray-500 text-[11px]">({p.role})</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Decisions Section */}
            {decisions.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-purple-700 dark:text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-purple-600" />
                  Keputusan Rapat (Decisions)
                </h3>
                <div className="space-y-2">
                  {decisions.map((dec, idx) => (
                    <div
                      key={dec.id || idx}
                      className="p-3 rounded-xl border border-purple-100 dark:border-purple-900/30 bg-purple-50/40 dark:bg-purple-900/10"
                    >
                      {dec.topic && <div className="text-xs font-bold text-purple-900 dark:text-purple-200 mb-1">{dec.topic}</div>}
                      <p className="text-xs text-purple-950 dark:text-purple-100 whitespace-pre-wrap">{dec.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Discussion Points */}
            {discussions.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  Poin Pembahasan (Discussion Notes)
                </h3>
                <div className="space-y-2">
                  {discussions.map((dis, idx) => (
                    <div
                      key={dis.id || idx}
                      className="p-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                    >
                      {dis.topic && <div className="text-xs font-bold text-gray-900 dark:text-white mb-1">{dis.topic}</div>}
                      <p className="text-xs text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{dis.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action Items */}
            {actionItems.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Action Items & Tindak Lanjut ({actionItems.length})
                </h3>
                <div className="divide-y divide-gray-100 dark:divide-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden bg-white dark:bg-gray-800">
                  {actionItems.map((act, idx) => (
                    <div key={act.id || idx} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex-1 min-w-0 pr-3">
                        {act.topic && <div className="text-[11px] font-semibold text-gray-400 uppercase">{act.topic}</div>}
                        <div className="text-xs text-gray-900 dark:text-white font-medium">{act.content}</div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 text-xs">
                        {act.pic && (
                          <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                            PIC: <strong>{act.pic}</strong>
                          </span>
                        )}
                        {act.dueDate && (
                          <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-medium">
                            Due: {act.dueDate}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            act.status === 'RESOLVED'
                              ? 'bg-green-100 text-green-700 dark:bg-green-900/40'
                              : act.status === 'IN_PROGRESS'
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40'
                              : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40'
                          }`}
                        >
                          {act.status || 'OPEN'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Meeting Capture / Screenshot */}
            {mom.attachments.length > 0 && (
              <div className="space-y-3 pt-2">
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Tangkapan Layar Rapat (Screen Capture)
                </h3>
                <div className="w-full">
                  {mom.attachments.map((att, idx) => (
                    <div
                      key={att.id || idx}
                      onClick={() => setSelectedImage(att.url)}
                      className="group relative border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden bg-gray-900/5 dark:bg-gray-950/40 p-2 cursor-pointer shadow-xs hover:shadow-md transition-shadow"
                    >
                      <div className="w-full flex items-center justify-center min-h-[220px] max-h-[520px] overflow-hidden">
                        <img
                          src={att.url}
                          alt={att.name}
                          className="w-full h-auto max-h-[500px] object-contain rounded-lg group-hover:scale-[1.01] transition-transform duration-200"
                        />
                      </div>
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white pointer-events-none">
                        <div className="px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur-xs flex items-center gap-1.5 text-xs font-semibold">
                          <Maximize2 className="w-4 h-4" />
                          <span>Klik untuk Perbesar (Full Size)</span>
                        </div>
                      </div>
                      {att.caption && (
                        <div className="p-2.5 text-xs font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-850 truncate border-t border-gray-100 dark:border-gray-800">
                          {att.caption}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Image Lightbox Modal */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-60 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setSelectedImage(null)}
        >
          <div className="relative max-w-5xl max-h-[90vh]">
            <img src={selectedImage} alt="Capture Preview" className="max-w-full max-h-[85vh] rounded-lg shadow-2xl" />
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute -top-10 right-0 p-1.5 rounded-full bg-white/20 hover:bg-white/40 text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
