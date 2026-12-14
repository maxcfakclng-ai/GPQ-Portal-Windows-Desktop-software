import React from 'react';
import { ImageOff, X } from 'lucide-react';
import { SafeImage } from './SafeImage';

export interface ArtworkPreviewData {
  title: string;
  subtitle: string;
  imageUrl?: string;
  colorName: string;
}

interface ArtworkLightboxProps {
  preview: ArtworkPreviewData | null;
  onClose: () => void;
}

export const ArtworkLightbox: React.FC<ArtworkLightboxProps> = ({ preview, onClose }) => {
  if (!preview) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-[#283549] bg-[#121926] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#1E2736] px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">{preview.title}</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              {preview.subtitle} · Color: {preview.colorName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close artwork preview"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="bg-[#0B0F17] p-6">
          {preview.imageUrl ? (
            <SafeImage
              src={preview.imageUrl}
              alt={`${preview.title} - ${preview.colorName}`}
              className="mx-auto max-h-[380px] w-full rounded-lg border border-[#1E2736] object-contain bg-[#0E131D]"
              fallback={
                <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-[#283549] text-slate-400">
                  <ImageOff className="h-8 w-8 mb-2 text-amber-400" />
                  <span className="text-xs">Artwork file unavailable in local uploads folder</span>
                </div>
              }
            />
          ) : (
            <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-[#283549] text-slate-500">
              <ImageOff className="h-8 w-8 mb-2" />
              <span className="text-xs">No color artwork uploaded</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
