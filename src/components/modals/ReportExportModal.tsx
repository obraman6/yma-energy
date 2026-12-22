import React from 'react';
import { X, Download } from 'lucide-react';

interface ReportExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  metrics: {
    totalRevenue: number;
    totalOrders: number;
    totalRepairs: number;
  };
}

export const ReportExportModal: React.FC<ReportExportModalProps> = ({
  isOpen,
  onClose,
  metrics,
}) => {
  if (!isOpen) return null;

  const handleDownloadPdf = () => {
    window.print();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-lg yma-modal overflow-hidden my-6">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-[#0D1520] via-[#172538] to-[#282012] text-white flex items-center justify-between border-b border-[#F6C445]/25">
          <div className="flex items-center gap-3">
            <img
              src="/logo.svg"
              alt="YMA ENERGY GROUP"
              className="w-10 h-10 object-contain shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-['Outfit'] font-extrabold text-sm tracking-tight text-white">
                  YMA ENERGY
                </span>
                <span className="yma-pill px-2 py-0.5 bg-[#F6C445]/15 border border-[#F6C445]/40 text-[#F6C445] text-[10px] font-bold uppercase tracking-[0.08em]">
                  GROUP
                </span>
              </div>
              <p className="text-[11px] text-[#FFF4D2]/80 font-medium mt-0.5">
                Executive Analytics Report
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-[12px] bg-white/10 hover:bg-white/20 text-white transition-colors"
            aria-label="Close report modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Report Content Preview */}
        <div className="p-6 space-y-4">
          <div className="p-4 rounded-[16px] bg-[var(--yma-input-bg)] border border-[var(--yma-border-subtle)] space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--yma-border-subtle)] pb-2">
              <span className="text-xs font-bold text-[var(--yma-text-secondary)]">
                Reporting Period
              </span>
              <span className="micro-label text-[var(--yma-primary)]">
                Live Firestore Summary
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-[12px] bg-[var(--yma-surface)] border border-[var(--yma-border-subtle)]">
                <span className="micro-label text-[var(--yma-text-muted)] block mb-1">Total Revenue</span>
                <span className="price-number text-sm font-extrabold text-[var(--yma-primary)]">
                  TZS {metrics.totalRevenue.toLocaleString()}
                </span>
              </div>

              <div className="p-3 rounded-[12px] bg-[var(--yma-surface)] border border-[var(--yma-border-subtle)]">
                <span className="micro-label text-[var(--yma-text-muted)] block mb-1">Fulfilled Orders</span>
                <span className="stat-number text-sm font-extrabold text-[var(--yma-text-primary)]">
                  {metrics.totalOrders}
                </span>
              </div>

              <div className="p-3 rounded-[12px] bg-[var(--yma-surface)] border border-[var(--yma-border-subtle)]">
                <span className="micro-label text-[var(--yma-text-muted)] block mb-1">Emergency Repairs</span>
                <span className="stat-number text-sm font-extrabold text-[#F05A3E]">
                  {metrics.totalRepairs}
                </span>
              </div>

              <div className="p-3 rounded-[12px] bg-[var(--yma-surface)] border border-[var(--yma-border-subtle)]">
                <span className="micro-label text-[var(--yma-text-muted)] block mb-1">Audit Status</span>
                <span className="font-['Outfit'] font-extrabold text-sm text-[var(--yma-success)]">
                  100% TRA EFD
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={handleDownloadPdf}
            className="btn-yma-primary w-full py-3 text-xs flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>Print / Save PDF Report</span>
          </button>
        </div>
      </div>
    </div>
  );
};
