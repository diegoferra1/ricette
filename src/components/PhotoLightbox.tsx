import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';

interface PhotoLightboxProps {
  src: string;
  alt: string;
  onClose: () => void;
}

export default function PhotoLightbox({
  src,
  alt,
  onClose,
}: PhotoLightboxProps) {
  const { t } = useI18n();

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [onClose]);

  return (
    <div
      id="photo-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      onClick={onClose}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-black/90 p-4 backdrop-blur-xs sm:p-6"
    >
      <button
        id="photo-lightbox-close-btn"
        type="button"
        onClick={onClose}
        aria-label={t.common.close}
        title={t.common.close}
        className="absolute top-4 right-4 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
      >
        <X className="h-5 w-5" />
      </button>

      <img
        src={src}
        alt={alt}
        onClick={(event) => event.stopPropagation()}
        className="max-h-[85vh] max-w-[95vw] rounded-xl object-contain shadow-2xl"
      />

      {alt && (
        <p
          onClick={(event) => event.stopPropagation()}
          className="mt-3 max-w-xl truncate text-center text-xs font-medium text-white/80 sm:text-sm"
        >
          {alt}
        </p>
      )}
    </div>
  );
}
