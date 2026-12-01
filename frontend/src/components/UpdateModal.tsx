import { useCallback, useEffect, useState } from "react";
import { useI18n } from "../i18n/I18nContext";
import {
  InstallProgress,
  UpdateInfo,
  installUpdate,
  openExternalReleaseUrl,
} from "../utils/updater";
import { IconArrowDownCircle, IconRefresh, IconWarning } from "./MacIcons";

interface UpdateModalProps {
  open: boolean;
  info: UpdateInfo | null;
  onClose: () => void;
}

type Phase =
  | { kind: "idle" }
  | { kind: "downloading"; progress: InstallProgress | null }
  | { kind: "restarting" }
  | { kind: "installer_launched" }
  | { kind: "opened_manually" }
  | { kind: "error"; message: string };

export default function UpdateModal({ open, info, onClose }: UpdateModalProps) {
  const { t, formatBytes, isWindows } = useI18n();
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });

  // Fresh state every time the dialog opens for a (possibly new) release.
  useEffect(() => {
    if (open) setPhase({ kind: "idle" });
  }, [open, info?.latestVersion]);

  const busy =
    phase.kind === "downloading" ||
    phase.kind === "restarting" ||
    phase.kind === "installer_launched";

  const handleClose = useCallback(() => {
    if (!busy) onClose();
  }, [busy, onClose]);

  const handleInstall = useCallback(async () => {
    if (!info || busy) return;
    setPhase({ kind: "downloading", progress: null });
    try {
      const outcome = await installUpdate(info, (progress) =>
        setPhase({ kind: "downloading", progress })
      );
      if (outcome === "browser_fallback") {
        onClose();
      } else {
        setPhase({ kind: outcome });
      }
    } catch (err) {
      setPhase({
        kind: "error",
        message: err instanceof Error ? err.message : String(err ?? ""),
      });
    }
  }, [info, busy, onClose]);

  useEffect(() => {
    if (!open || !info) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        handleClose();
      } else if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        if (phase.kind === "idle" || phase.kind === "error") void handleInstall();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [open, info, phase.kind, handleClose, handleInstall]);

  if (!open || !info) return null;

  const trimmedNotes = info.releaseNotes.trim();
  const hasAssetSize =
    info.assetSizeBytes !== null &&
    Number.isFinite(info.assetSizeBytes) &&
    info.assetSizeBytes > 0;

  const progress = phase.kind === "downloading" ? phase.progress : null;
  const total = progress?.total ?? null;
  const percent =
    progress && total && total > 0
      ? Math.min(100, Math.round((progress.downloaded / total) * 100))
      : null;
  const downloadDone = percent !== null && percent >= 100;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-modal-title"
      onClick={handleClose}
      className="lg-fade-in fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="lg-surface lg-pop-in max-w-[430px] w-full rounded-[22px] p-5"
      >
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl shrink-0 border bg-[#0A84FF]/15 border-[#0A84FF]/35 text-[#0A84FF] flex items-center justify-center">
            <IconArrowDownCircle className="w-[19px] h-[19px]" />
          </div>

          <div className="min-w-0 flex-1">
            <h3
              id="update-modal-title"
              className="text-[14.5px] font-semibold tracking-tight text-[#F2F2F7]"
            >
              {t.update.modalTitle(info.latestVersion)}
            </h3>

            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#0A84FF]/15 border border-[#0A84FF]/30 text-[11.5px] font-medium text-[#64D2FF] tabular-nums">
                <span>
                  {t.update.versionTransition(
                    info.currentVersion,
                    info.latestVersion
                  )}
                </span>
                {hasAssetSize && info.assetSizeBytes !== null && (
                  <>
                    <span className="text-[#64D2FF]/50" aria-hidden="true">
                      •
                    </span>
                    <span>{formatBytes(info.assetSizeBytes)}</span>
                  </>
                )}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4">
          <p className="text-[11px] font-medium text-[#8E8E93] mb-1.5">
            {t.update.releaseNotesLabel}
          </p>
          <div className="max-h-[140px] overflow-y-auto bg-[#1C1C1E] border border-white/[0.07] rounded-xl px-3.5 py-2.5 text-[12px] text-[#D1D1D6] whitespace-pre-line leading-relaxed select-text">
            {trimmedNotes || t.update.defaultNotes}
          </div>
        </div>

        {/* Status area */}
        <div className="mt-3.5 min-h-[40px]" aria-live="polite">
          {phase.kind === "idle" && (
            <p className="text-[11.5px] text-[#8E8E93] leading-relaxed">
              {t.update.autoInstallHint}
            </p>
          )}

          {phase.kind === "downloading" && (
            <div>
              <div className="flex items-center justify-between gap-3 text-[11.5px] tabular-nums">
                <span className="text-[#E5E5EA] font-medium">
                  {downloadDone ? t.update.installingLabel : t.update.downloadingLabel}
                </span>
                <span className="text-[#8E8E93]">
                  {progress && progress.downloaded > 0
                    ? total
                      ? `${formatBytes(progress.downloaded)} / ${formatBytes(total)}`
                      : formatBytes(progress.downloaded)
                    : ""}
                </span>
              </div>
              <div className="mt-2 h-[6px] w-full rounded-full bg-black/35 shadow-[inset_0_0.5px_1px_rgba(0,0,0,0.5)] overflow-hidden">
                {percent !== null && !downloadDone ? (
                  <div
                    className="lg-update-meter h-full rounded-full"
                    style={{ width: `${Math.max(3, percent)}%` }}
                  />
                ) : (
                  <div className="lg-update-meter lg-update-meter-indeterminate h-full w-1/3 rounded-full" />
                )}
              </div>
            </div>
          )}

          {(phase.kind === "restarting" ||
            phase.kind === "installer_launched" ||
            phase.kind === "opened_manually") && (
            <p className="text-[12px] text-[#E5E5EA] leading-relaxed inline-flex items-start gap-2">
              <IconRefresh className="w-[15px] h-[15px] text-[#30D158] shrink-0 mt-[1px]" />
              <span>
                {phase.kind === "restarting"
                  ? t.update.restartingLabel
                  : phase.kind === "installer_launched"
                  ? t.update.installerLaunchedLabel
                  : t.update.openedManuallyLabel}
              </span>
            </p>
          )}

          {phase.kind === "error" && (
            <div className="space-y-1.5">
              <p className="text-[12px] text-[#FFD60A] leading-relaxed inline-flex items-start gap-2">
                <IconWarning className="w-[15px] h-[15px] shrink-0 mt-[1px]" />
                <span>{t.update.installFailed}</span>
              </p>
              {phase.message && (
                <p className="text-[10.5px] text-[#636366] font-mono break-words select-text">
                  {phase.message}
                </p>
              )}
              {!isWindows && (
                <p className="text-[11.5px] text-[#8E8E93] leading-relaxed">
                  <span>{t.update.macGatekeeperHint} </span>
                  <code className="select-text font-mono text-[10.5px] text-[#D1D1D6] bg-[#1C1C1E] border border-white/[0.08] rounded px-1.5 py-0.5">
                    xattr -cr /Applications/UniPhoto.app
                  </code>
                </p>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              void openExternalReleaseUrl(
                phase.kind === "error" ? info.downloadUrl : info.releasePageUrl
              );
            }}
            className="text-[12px] font-medium text-[#8E8E93] hover:text-[#64D2FF] disabled:opacity-40 transition-colors cursor-pointer truncate"
          >
            {phase.kind === "error"
              ? t.update.btnManualDownload
              : t.update.btnViewReleasePage}
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {phase.kind !== "restarting" && phase.kind !== "installer_launched" && (
              <button
                type="button"
                disabled={busy}
                onClick={handleClose}
                className="lg-btn px-3.5 py-1.5 rounded-full text-[12.5px] font-medium text-[#F2F2F7] transition-colors cursor-pointer"
              >
                {phase.kind === "opened_manually" ? t.update.btnClose : t.update.btnLater}
              </button>
            )}

            {(phase.kind === "idle" ||
              phase.kind === "error" ||
              phase.kind === "downloading") && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleInstall()}
                className="lg-btn-tint text-white px-4 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <IconArrowDownCircle className="w-[14px] h-[14px]" />
                <span>
                  {phase.kind === "error"
                    ? t.update.btnRetry
                    : phase.kind === "downloading"
                    ? percent !== null && !downloadDone
                      ? `${percent}%`
                      : t.update.installingLabel
                    : t.update.btnInstallNow}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
