import { useEffect } from "react";
import { EmptyBinResponse } from "../api/PhotoApi";
import { useI18n } from "../i18n/I18nContext";
import { IconCheckCircle, IconClose, IconWarning } from "./MacIcons";

export interface CleanupReportModalProps {
  open: boolean;
  report: EmptyBinResponse | null;
  onClose: () => void;
}

export default function CleanupReportModal({
  open,
  report,
  onClose,
}: CleanupReportModalProps) {
  const { t, formatBytes } = useI18n();

  useEffect(() => {
    if (!open || !report) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [open, report, onClose]);

  if (!open || !report) return null;

  const hasFailures = report.failed_count > 0;
  const badgeToneClasses = hasFailures
    ? "bg-[#FFD60A]/15 border-[#FFD60A]/35 text-[#FFD60A]"
    : "bg-[#30D158]/15 border-[#30D158]/35 text-[#32D74B]";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cleanup-report-title"
      onClick={onClose}
      className="lg-fade-in fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="lg-surface lg-pop-in max-w-[460px] w-full rounded-[22px] p-5"
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl shrink-0 border flex items-center justify-center ${badgeToneClasses}`}
          >
            {hasFailures ? (
              <IconWarning className="w-[18px] h-[18px]" />
            ) : (
              <IconCheckCircle className="w-[18px] h-[18px]" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h3
              id="cleanup-report-title"
              className="text-[14.5px] font-semibold tracking-tight text-[#F2F2F7]"
            >
              {t.bin.reportTitle}
            </h3>
            <p className="text-[12.5px] text-[#AEAEB2] leading-relaxed mt-0.5">
              {t.bin.reportSubtitle(report.deleted_count, report.failed_count)}
            </p>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="bg-[#1C1C1E] border border-white/[0.07] rounded-xl px-3 py-2">
            <p className="text-[11px] text-[#8E8E93]">
              {t.bin.reportDeletedLabel}
            </p>
            <p className="text-[14px] font-semibold text-[#32D74B] tabular-nums mt-0.5">
              {report.deleted_count}
            </p>
          </div>

          <div className="bg-[#1C1C1E] border border-white/[0.07] rounded-xl px-3 py-2">
            <p className="text-[11px] text-[#8E8E93]">
              {t.bin.reportFailedLabel}
            </p>
            <p
              className={`text-[14px] font-semibold tabular-nums mt-0.5 ${
                hasFailures ? "text-[#FF6961]" : "text-[#F2F2F7]"
              }`}
            >
              {report.failed_count}
            </p>
          </div>

          <div className="bg-[#1C1C1E] border border-white/[0.07] rounded-xl px-3 py-2">
            <p className="text-[11px] text-[#8E8E93]">
              {t.bin.reportFreedLabel}
            </p>
            <p className="text-[14px] font-semibold text-[#64D2FF] tabular-nums mt-0.5">
              {formatBytes(report.freed_bytes)}
            </p>
          </div>
        </div>

        {/* Per-item scrollable result rows */}
        {report.results.length > 0 && (
          <div className="mt-3.5 max-h-[240px] overflow-y-auto bg-[#1C1C1E] border border-white/[0.07] rounded-xl divide-y divide-white/[0.06]">
            {report.results.map((item) => {
              const failureReason =
                item.error === "volume_disconnected"
                  ? t.bin.reportErrDisconnected
                  : item.error || t.bin.reportErrFailed;

              return (
                <div
                  key={`${item.id}-${item.file_name}`}
                  className="px-3.5 py-2 flex items-start justify-between gap-2.5 text-[12px]"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {item.ok ? (
                      <IconCheckCircle className="w-3.5 h-3.5 text-[#30D158] shrink-0 mt-[2px]" />
                    ) : (
                      <IconClose className="w-3.5 h-3.5 text-[#FF453A] shrink-0 mt-[2px]" />
                    )}
                    <div className="min-w-0">
                      <p
                        title={item.file_name}
                        className="text-[#F2F2F7] font-medium truncate"
                      >
                        {item.file_name}
                      </p>
                      {!item.ok && (
                        <p className="text-[11px] text-[#FF6961] mt-0.5 leading-snug">
                          {failureReason}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-5 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="lg-btn-tint text-white px-4 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer"
          >
            {t.bin.reportClose}
          </button>
        </div>
      </div>
    </div>
  );
}
