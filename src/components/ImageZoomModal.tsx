import React from 'react';
import { X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const ImageZoomModal: React.FC = () => {
  const { zoomImageUrl, setZoomImageUrl } = useStore();
  if (!zoomImageUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setZoomImageUrl(null)}
    >
      <button
        type="button"
        onClick={() => setZoomImageUrl(null)}
        className="absolute top-5 right-5 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white"
        aria-label="Close zoom view"
      >
        <X className="w-5 h-5" />
      </button>
      <img
        src={zoomImageUrl}
        alt="Enlarged product view"
        className="max-w-full max-h-[88vh] rounded-2xl object-contain shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
};
