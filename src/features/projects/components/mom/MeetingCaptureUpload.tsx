import { useState, useEffect, useRef, useCallback } from 'react';
import { Upload, X, Image as ImageIcon, Clipboard, AlertCircle, RefreshCw } from 'lucide-react';
import type { MoMAttachment } from '@/modules/projects/types';

interface MeetingCaptureUploadProps {
  attachments: MoMAttachment[];
  onChange: (attachments: MoMAttachment[]) => void;
}

// Maximum 0.5 MB (500 KB / 512 KB)
const MAX_FILE_SIZE_BYTES = 512 * 1024;

/**
 * Compresses an image if needed to ensure it fits comfortably under 0.5 MB
 */
async function compressImageIfNeeded(file: File): Promise<{ url: string; size: number; name: string; type: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        // If file is already strictly under 0.5 MB
        if (file.size <= MAX_FILE_SIZE_BYTES && dataUrl.length * 0.75 <= MAX_FILE_SIZE_BYTES) {
          resolve({
            url: dataUrl,
            size: file.size,
            name: file.name,
            type: file.type || 'image/png',
          });
          return;
        }

        // Downscale with canvas to fit under 0.5 MB
        try {
          let { width, height } = img;
          const maxDim = 1920;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ url: dataUrl, size: file.size, name: file.name, type: file.type });
            return;
          }

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          // Try exporting as JPEG at 0.8
          let quality = 0.82;
          let compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
          let approxSize = Math.round((compressedDataUrl.length - 'data:image/jpeg;base64,'.length) * 0.75);

          // If still over 0.5 MB, reduce quality further
          if (approxSize > MAX_FILE_SIZE_BYTES) {
            quality = 0.65;
            compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
            approxSize = Math.round((compressedDataUrl.length - 'data:image/jpeg;base64,'.length) * 0.75);
          }

          resolve({
            url: compressedDataUrl,
            size: approxSize,
            name: file.name.replace(/\.[^/.]+$/, '') + '.jpg',
            type: 'image/jpeg',
          });
        } catch {
          resolve({ url: dataUrl, size: file.size, name: file.name, type: file.type });
        }
      };
      img.onerror = () => resolve({ url: dataUrl, size: file.size, name: file.name, type: file.type });
      img.src = dataUrl;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function MeetingCaptureUpload({ attachments, onChange }: MeetingCaptureUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const activeAttachment = attachments[0] || null;

  const handleProcessFile = useCallback(async (file: File) => {
    setErrorMsg(null);
    if (!file.type.startsWith('image/')) {
      setErrorMsg('File harus berupa gambar (PNG, JPG, JPEG).');
      return;
    }

    setIsProcessing(true);
    try {
      const processed = await compressImageIfNeeded(file);

      if (processed.size > MAX_FILE_SIZE_BYTES) {
        setErrorMsg(
          `Ukuran gambar melebihi batas maksimal 0.5 MB (${(processed.size / 1024).toFixed(0)} KB). Silakan pilih gambar yang lebih kecil.`
        );
        return;
      }

      const singleAttachment: MoMAttachment = {
        id: `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name: processed.name || `Capture_${new Date().toISOString().slice(0, 10)}.jpg`,
        url: processed.url,
        type: processed.type,
        size: processed.size,
        caption: activeAttachment?.caption || '',
        uploadedAt: new Date().toISOString(),
      };

      // Strict limit: exactly 1 image
      onChange([singleAttachment]);
    } catch (err) {
      console.error('Failed to process image:', err);
      setErrorMsg('Gagal memproses gambar. Silakan coba kembali.');
    } finally {
      setIsProcessing(false);
    }
  }, [activeAttachment, onChange]);

  // Clipboard Paste listener (Ctrl+V)
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            handleProcessFile(file);
            break; // Max 1 image
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handleProcessFile]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleProcessFile(e.dataTransfer.files[0]);
    }
  };

  const handleRemove = () => {
    setErrorMsg(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onChange([]);
  };

  const handleCaptionChange = (caption: string) => {
    if (!activeAttachment) return;
    onChange([{ ...activeAttachment, caption }]);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
          Attachment Capture (Maksimal 1 Gambar, Maks. 0.5 MB)
        </label>
        <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
          <Clipboard className="w-3.5 h-3.5 text-blue-500" />
          Bisa tekan <strong>Ctrl + V</strong> untuk paste screenshot
        </span>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-start justify-between gap-2 text-xs text-red-700 dark:text-red-300">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-500 hover:text-red-700 p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple={false}
        className="hidden"
        onChange={e => {
          if (e.target.files && e.target.files[0]) {
            handleProcessFile(e.target.files[0]);
          }
          // Reset value so selecting the same file again triggers onChange
          e.target.value = '';
        }}
      />

      {/* If an image is already attached, display single image preview */}
      {activeAttachment ? (
        <div className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden bg-white dark:bg-gray-800 shadow-xs">
          <div className="relative w-full min-h-[280px] max-h-[520px] bg-gray-900/5 dark:bg-gray-950/40 p-3 overflow-hidden flex items-center justify-center border-b border-gray-200 dark:border-gray-700">
            {activeAttachment.url ? (
              <img
                src={activeAttachment.url}
                alt={activeAttachment.name}
                className="w-full h-auto max-h-[480px] object-contain rounded-lg shadow-xs"
              />
            ) : (
              <ImageIcon className="w-10 h-10 text-gray-400" />
            )}

            <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
              <button
                type="button"
                onClick={() => {
                  if (fileInputRef.current) fileInputRef.current.value = '';
                  fileInputRef.current?.click();
                }}
                className="px-2.5 py-1.5 rounded-lg bg-black/70 hover:bg-black/90 text-white text-[11px] font-medium backdrop-blur-xs flex items-center gap-1.5 transition-colors shadow-md cursor-pointer"
                title="Ganti dengan gambar lain"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Ganti Gambar
              </button>
              <button
                type="button"
                onClick={handleRemove}
                className="p-1.5 rounded-lg bg-red-600/80 hover:bg-red-600 text-white shadow-md transition-colors cursor-pointer"
                title="Hapus gambar"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/70 text-white text-[11px] font-medium backdrop-blur-xs flex items-center gap-2 z-10 shadow-md">
              <span className="max-w-[200px] truncate">{activeAttachment.name}</span>
              <span className="text-white/60">•</span>
              <span>{((activeAttachment.size || 0) / 1024).toFixed(0)} KB / 500 KB</span>
            </div>
          </div>

          <div className="p-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50">
            <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
              Keterangan / Catatan Gambar
            </label>
            <input
              type="text"
              placeholder="Contoh: Absensi kehadiran Teams Moana Sprint 5"
              value={activeAttachment.caption || ''}
              onChange={e => handleCaptionChange(e.target.value)}
              className="w-full text-xs px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>
      ) : (
        /* Dropzone when no image is uploaded yet */
        <div
          onDragOver={e => e.preventDefault()}
          onDrop={handleDrop}
          onClick={() => {
            if (fileInputRef.current) fileInputRef.current.value = '';
            fileInputRef.current?.click();
          }}
          className="border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-400 rounded-xl p-6 text-center cursor-pointer transition-colors bg-gray-50/50 dark:bg-gray-800/40 hover:bg-blue-50/30 dark:hover:bg-blue-900/10 group"
        >
          <div className="flex flex-col items-center justify-center gap-2">
            <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform">
              <Upload className="w-5 h-5" />
            </div>
            <div className="text-xs text-gray-700 dark:text-gray-200">
              <span className="font-semibold text-blue-600 dark:text-blue-400">
                {isProcessing ? 'Memproses gambar...' : 'Klik untuk upload screenshot'}
              </span>{' '}
              atau drag and drop
            </div>
            <p className="text-[11px] text-gray-400 dark:text-gray-500">
              Maksimal 1 gambar capture (maks. 0.5 MB). Format PNG, JPG, JPEG
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
