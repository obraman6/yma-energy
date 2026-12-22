import React from 'react';
import { AlertTriangle, LogOut, Trash2, X, Loader2, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'delete' | 'logout' | 'warning' | 'success';
  isLoading?: boolean;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText,
  cancelText,
  type = 'warning',
  isLoading = false,
}) => {
  const { language } = useLanguage();

  if (!isOpen) return null;

  const resolvedCancelText = cancelText || (language === 'sw' ? 'Ghairi' : 'Cancel');
  const resolvedConfirmText =
    confirmText ||
    (type === 'delete'
      ? language === 'sw'
        ? 'Ndio, Futa'
        : 'Yes, Delete'
      : type === 'logout'
      ? language === 'sw'
        ? 'Ndio, Toka'
        : 'Yes, Log Out'
      : language === 'sw'
      ? 'Ndio, Tekeleza'
      : 'Confirm');

  const Icon =
    type === 'logout'
      ? LogOut
      : type === 'delete'
      ? Trash2
      : type === 'success'
      ? ShieldCheck
      : AlertTriangle;

  const iconBg =
    type === 'delete'
      ? 'bg-[#C62828]/12 dark:bg-[#EF5350]/18 text-[#C62828] dark:text-[#EF5350] border border-[#C62828]/25 dark:border-[#EF5350]/30'
      : type === 'success'
      ? 'bg-[#2E7D32]/12 dark:bg-[#4CAF50]/18 text-[#2E7D32] dark:text-[#4CAF50] border border-[#2E7D32]/25 dark:border-[#4CAF50]/30'
      : 'bg-[#D29F22]/15 dark:bg-[#E5C065]/18 text-[#D29F22] dark:text-[#E5C065] border border-[#D29F22]/30 dark:border-[#E5C065]/35';

  const confirmBtnClass =
    type === 'delete'
      ? 'bg-[#C62828] hover:bg-[#A81F1F] dark:bg-[#EF5350] dark:hover:bg-[#E53935] text-white rounded-[12px]'
      : type === 'success'
      ? 'bg-[#2E7D32] hover:bg-[#256628] dark:bg-[#4CAF50] dark:hover:bg-[#43A047] text-white rounded-[12px]'
      : 'btn-yma-primary';

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-[#0D1520]/75 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
    >
      <div className="yma-modal relative w-full max-w-sm shadow-2xl p-6 space-y-4 text-center">
        <button
          type="button"
          onClick={onClose}
          disabled={isLoading}
          aria-label={language === 'sw' ? 'Funga' : 'Close'}
          className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-[var(--yma-muted)] hover:text-[var(--yma-text-primary)] hover:bg-[var(--yma-input)] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Circular Icon Badge (Design System: icon inside circle at top) */}
        <div className={`w-14 h-14 rounded-full mx-auto flex items-center justify-center ${iconBg}`}>
          <Icon className="w-6 h-6" />
        </div>

        <div className="space-y-1.5">
          <h3 className="font-heading text-lg font-extrabold tracking-[-0.3px] text-[var(--yma-text-primary)]">
            {title}
          </h3>
          <p className="text-xs sm:text-[13px] text-[var(--yma-text-secondary)] leading-relaxed">
            {message}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="font-heading py-2.5 px-4 rounded-[12px] border border-[var(--yma-border-strong)] bg-transparent text-[var(--yma-text-primary)] font-bold text-xs hover:bg-[var(--yma-input)] transition-colors disabled:opacity-50"
          >
            {resolvedCancelText}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`font-heading py-2.5 px-4 font-extrabold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md disabled:opacity-60 ${confirmBtnClass}`}
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{language === 'sw' ? 'Inatekeleza...' : 'Processing...'}</span>
              </>
            ) : (
              <span>{resolvedConfirmText}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
