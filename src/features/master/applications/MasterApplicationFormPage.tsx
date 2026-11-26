import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Trash2, Layers, ShieldCheck } from 'lucide-react';
import {
  useGetMasterApplication,
  useCreateMasterApplication,
  useUpdateMasterApplication,
  useDeleteMasterApplication,
} from '@/modules/master/applications/hooks/useMasterApplications';
import { ConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { AuditInfo } from '@/shared/components/common/AuditInfo';

export function MasterApplicationFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = Boolean(id);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const { data: application, isLoading: isAppLoading } = useGetMasterApplication(id || '');

  const createMutation = useCreateMasterApplication();
  const updateMutation = useUpdateMasterApplication();
  const deleteMutation = useDeleteMasterApplication();

  const [formData, setFormData] = useState({
    name: '',
    platform: '',
    description: '',
    isActive: true,
  });

  const [error, setError] = useState('');

  useEffect(() => {
    if (application && isEditing) {
      setFormData({
        name: application.name || '',
        platform: application.platform || '',
        description: application.description || '',
        isActive: application.isActive !== undefined ? application.isActive : true,
      });
    }
  }, [application, isEditing]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData(prev => ({ ...prev, [name]: checked }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.name.trim()) {
      setError('Nama aplikasi wajib diisi');
      return;
    }

    const payload = {
      name: formData.name.trim(),
      platform: formData.platform.trim() || undefined,
      description: formData.description.trim() || undefined,
      isActive: formData.isActive,
    };

    if (isEditing) {
      updateMutation.mutate(
        { id: id!, data: payload },
        {
          onSuccess: () => {
            navigate('/master/applications');
          },
          onError: (err: any) => {
            setError(err?.message || 'Gagal memperbarui master aplikasi');
          },
        }
      );
    } else {
      createMutation.mutate(payload, {
        onSuccess: () => {
          navigate('/master/applications');
        },
        onError: (err: any) => {
          setError(err?.message || 'Gagal membuat master aplikasi');
        },
      });
    }
  };

  const handleDelete = () => {
    setIsDeleteDialogOpen(true);
  };

  const handleConfirmDelete = () => {
    deleteMutation.mutate(id!, {
      onSuccess: () => {
        setIsDeleteDialogOpen(false);
        navigate('/master/applications');
      },
      onError: (err: any) => {
        setIsDeleteDialogOpen(false);
        setError(err?.message || 'Gagal menghapus master aplikasi. Pastikan aplikasi tidak digunakan di project yang aktif.');
      }
    });
  };

  if (isEditing && isAppLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
        <span className="ml-3 text-secondary">Memuat detail aplikasi...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant pb-6">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate('/master/applications')}
            className="p-2 hover:bg-surface-container-low rounded-full transition-colors cursor-pointer text-secondary"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-3xl font-bold text-on-background mb-1">
              {isEditing ? 'Edit Master Aplikasi' : 'Tambah Master Aplikasi Baru'}
            </h1>
            <p className="text-secondary text-sm">
              {isEditing
                ? `Ubah konfigurasi master untuk ${application?.name || ''}`
                : 'Daftarkan aplikasi baru ke dalam katalog master sistem.'}
            </p>
          </div>
        </div>
        {isEditing && (
          <button
            type="button"
            onClick={handleDelete}
            className="flex items-center gap-2 px-4 py-2 border border-error/30 text-error rounded-lg hover:bg-error/5 transition-colors text-sm font-semibold shadow-sm cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Hapus Aplikasi</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 bg-error-container text-error text-sm rounded-lg border border-error/20 font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Info Card */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 flex flex-col gap-6">
            <h2 className="text-lg font-bold text-on-background border-b border-outline-variant pb-3 flex items-center gap-2">
              <Layers className="w-5 h-5 text-primary" />
              <span>Informasi Aplikasi</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex flex-col gap-2">
                <label htmlFor="name" className="text-sm font-semibold text-on-background">
                  Nama Aplikasi <span className="text-error">*</span>
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
                  placeholder="e.g. Polaris, HCM Web, MyTelkomsel"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="platform" className="text-sm font-semibold text-on-background">
                  Platform
                </label>
                <input
                  id="platform"
                  name="platform"
                  type="text"
                  value={formData.platform}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
                  placeholder="e.g. Web, Mobile, OS, Backend"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="description" className="text-sm font-semibold text-on-background">
                Deskripsi
              </label>
              <textarea
                id="description"
                name="description"
                rows={4}
                value={formData.description}
                onChange={handleChange}
                className="w-full px-4 py-2.5 border border-outline-variant rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary bg-background"
                placeholder="Deskripsi ruang lingkup aplikasi..."
              />
            </div>
          </div>
        </div>

        {/* Status / Settings Card */}
        <div className="flex flex-col gap-6">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6 flex flex-col gap-4">
            <h2 className="text-lg font-bold text-on-background border-b border-outline-variant pb-3 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" />
              <span>Status</span>
            </h2>

            <div className="flex items-center justify-between py-2">
              <div>
                <div className="text-sm font-semibold text-on-background">Aktif</div>
                <div className="text-xs text-secondary">Aplikasi dapat dipilih pada pembuatan project</div>
              </div>
              <input
                type="checkbox"
                name="isActive"
                checked={formData.isActive}
                onChange={handleChange}
                className="w-4 h-4 text-primary rounded border-outline-variant focus:ring-primary cursor-pointer"
              />
            </div>
          </div>

          {/* Audit Info if editing */}
          {isEditing && application && (
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm p-6">
              <h2 className="text-base font-bold text-on-background border-b border-outline-variant pb-3 mb-4">
                Informasi Sistem
              </h2>
              <AuditInfo
                createdAt={application.createdAt}
                updatedAt={application.updatedAt}
                createdBy={application.createdBy}
                updatedBy={application.updatedBy}
              />
            </div>
          )}

          {/* Form Actions */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/master/applications')}
              className="flex-1 px-4 py-2.5 border border-outline-variant text-secondary rounded-lg hover:bg-surface-container-low transition-colors text-sm font-semibold shadow-sm text-center cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-on-primary rounded-lg hover:bg-primary/90 transition-colors text-sm font-semibold shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isEditing ? 'Perbarui' : 'Simpan'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        title="Hapus Master Aplikasi"
        message={`Apakah Anda yakin ingin menghapus master aplikasi "${application?.name || ''}"? Tindakan ini tidak dapat dibatalkan jika ada project yang terkait.`}
        confirmText="Hapus Aplikasi"
        cancelText="Batal"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onClose={() => setIsDeleteDialogOpen(false)}
      />
    </div>
  );
}
