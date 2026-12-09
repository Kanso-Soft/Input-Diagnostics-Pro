import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  icon?: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  headerActions?: React.ReactNode;
  maxWidthClass?: string;
  className?: string;
}

export const ModalShell: React.FC<ModalShellProps> = React.memo(({
  isOpen,
  onClose,
  title,
  icon,
  subtitle,
  children,
  footer,
  headerActions,
  maxWidthClass = 'max-w-4xl',
  className = '',
}) => {
  const modalRef = useRef<HTMLDivElement>(null);

  // Dismiss on Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        ref={modalRef}
        className={`w-full ${maxWidthClass} max-h-[85vh] flex flex-col rounded-2xl bg-[#0e1322] border-none shadow-[0_24px_50px_rgba(0,0,0,0.7)] text-slate-100 overflow-hidden select-none animate-in zoom-in-95 duration-150 ${className}`}
        style={{ border: 'none' }}
      >
        {/* ── Fixed Header ────────────────────────────────────── */}
        <div className="flex-shrink-0 h-[56px] px-6 flex items-center justify-between bg-[#12182b] border-b border-white/5 select-none">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div className="w-8 h-8 rounded-lg bg-sky-500/10 flex items-center justify-center text-cyan-400 shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0 flex flex-col justify-center">
              <div className="text-sm font-semibold text-white tracking-wide truncate">
                {title}
              </div>
              {subtitle && (
                <div className="text-xs text-slate-400 truncate">
                  {subtitle}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {headerActions}
            <button
              onClick={onClose}
              aria-label="Close dialog"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ── Scrollable Body ──────────────────────────────────── */}
        <div className="flex-1 min-h-0 overflow-y-auto p-6 bg-[#0e1322]">
          {children}
        </div>

        {/* ── Optional Fixed Footer ────────────────────────────── */}
        {footer && (
          <div className="flex-shrink-0 min-h-[56px] px-6 py-3 flex items-center justify-between bg-[#12182b] border-t border-white/5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
});
