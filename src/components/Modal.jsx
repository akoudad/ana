import React, { useEffect } from 'react';

export default function Modal({ open, onClose, title, children, footer, width = 'w-[460px]' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[200] bg-black/70 flex items-center justify-center no-drag animate-fade-in" onClick={onClose}>
      <div
        className={`bg-bg-1 border border-line-2 rounded-2xl shadow-pop p-5 ${width} max-w-[90vw] animate-slide-up`}
        onClick={e => e.stopPropagation()}
      >
        {title && <h2 className="text-[15px] font-semibold mb-4">{title}</h2>}
        <div>{children}</div>
        {footer && <div className="mt-5 flex gap-2 justify-end">{footer}</div>}
      </div>
    </div>
  );
}
