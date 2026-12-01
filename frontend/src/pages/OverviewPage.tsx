import { useCallback, useEffect, useRef, useState } from "react";
import {
  LibrarySummaryResponse,
  SummaryCategoryStat,
  fetchLibrarySummaryApi,
  resolveApiBase,
} from "../api/PhotoApi";
import LanguageSwitcher from "../components/LanguageSwitcher";
import {
  IconBinTray,
  IconBlur,
  IconChevronRight,
  IconDuplicates,
  IconFolder,
  IconQuestionCircle,
  IconRefresh,
  IconScreenshot,
  IconSimilars,
  IconSparkles,
  IconVideo,
  IconWarning,
} from "../components/MacIcons";
import { useI18n } from "../i18n/I18nContext";
import { SidebarFilter } from "../utils/photoHelpers";
import { FALLBACK_APP_VERSION, UpdateInfo } from "../utils/updater";

export interface OverviewPageProps {
  refreshKey: number;
  initialSummary?: LibrarySummaryResponse | null;
  appVersion?: string;
  updateInfo?: UpdateInfo | null;
  isCheckingUpdate?: boolean;
  isModalOpen?: boolean;
  onOpenUpdateModal?: () => void;
  onManualCheckUpdate?: () => void;
  onOpenTutorial?: () => void;
  onScanOther: () => void;
  onOpenResults: (tab: SidebarFilter) => void;
  onRunAiCluster: () => void;
  onSummaryLoaded?: (binCount: number) => void;
  onSummaryUpdate?: (summary: LibrarySummaryResponse) => void;
  onErrorToast?: (err: unknown) => void;
}

const EMPTY_STAT: SummaryCategoryStat = {
  count: 0,
  group_count: 0,
  bytes: 0,
  reclaimable_bytes: 0,
  preview_photo_ids: [],
};

function formatHistoryDate(raw: string, lang: "vi" | "en"): string {
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return raw;
  }
  try {
    return parsed.toLocaleString(lang === "vi" ? "vi-VN" : "en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return parsed.toLocaleDateString();
  }
}

export default function OverviewPage({
  refreshKey,
  initialSummary = null,
  appVersion = FALLBACK_APP_VERSION,
  updateInfo = null,
  isCheckingUpdate = false,
  onOpenUpdateModal,
  onManualCheckUpdate,
  onOpenTutorial,
  onScanOther,
  onOpenResults,
  onRunAiCluster,
  onSummaryLoaded,
  onSummaryUpdate,
  onErrorToast,
}: OverviewPageProps) {
  const { lang, t, formatBytes, isWindows } = useI18n();
  const [summary, setSummary] = useState<LibrarySummaryResponse | null>(
    initialSummary ?? null
  );
  const [apiBase, setApiBase] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(() => !initialSummary);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const mountedRef = useRef<boolean>(true);
  const requestIdRef = useRef<number>(0);
  const lastFocusFetchAtRef = useRef<number>(0);
  const initialSummaryRef = useRef<LibrarySummaryResponse | null>(
    initialSummary
  );
  initialSummaryRef.current = initialSummary;
  const onSummaryLoadedRef = useRef(onSummaryLoaded);
  const onSummaryUpdateRef = useRef(onSummaryUpdate);
  const onErrorToastRef = useRef(onErrorToast);

  useEffect(() => {
    onSummaryLoadedRef.current = onSummaryLoaded;
  }, [onSummaryLoaded]);

  useEffect(() => {
    onSummaryUpdateRef.current = onSummaryUpdate;
  }, [onSummaryUpdate]);

  useEffect(() => {
    onErrorToastRef.current = onErrorToast;
  }, [onErrorToast]);

  useEffect(() => {
    let active = true;
    void resolveApiBase().then((resolvedBase) => {
      if (active) {
        setApiBase(resolvedBase);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (initialSummary) {
      setSummary(initialSummary);
      setIsLoading(false);
    }
  }, [initialSummary]);

  const loadSummary = useCallback(async (manual = false) => {
    const reqId = ++requestIdRef.current;
    if (manual) {
      setIsRefreshing(true);
    }
    try {
      const [data, resolvedBase] = await Promise.all([
        fetchLibrarySummaryApi(manual),
        resolveApiBase(),
      ]);
      if (!mountedRef.current || reqId !== requestIdRef.current) return;
      setApiBase(resolvedBase);
      setSummary(data);
      onSummaryLoadedRef.current?.(data.categories.bin.count);
      onSummaryUpdateRef.current?.(data);
    } catch (err) {
      if (!mountedRef.current || reqId !== requestIdRef.current) return;
      onErrorToastRef.current?.(err);
    } finally {
      if (mountedRef.current && reqId === requestIdRef.current) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (refreshKey > 0 || !initialSummaryRef.current) {
      void loadSummary(false);
    }
    return () => {
      mountedRef.current = false;
    };
  }, [refreshKey, loadSummary]);

  useEffect(() => {
    const handleFocus = () => {
      const now = Date.now();
      if (now - lastFocusFetchAtRef.current < 10_000) {
        return;
      }
      lastFocusFetchAtRef.current = now;
      void loadSummary(false);
    };
    window.addEventListener("focus", handleFocus);
    return () => {
      window.removeEventListener("focus", handleFocus);
    };
  }, [loadSummary]);

  const libraryCount = summary?.library.count ?? 0;
  const libraryBytes = summary?.library.bytes ?? 0;
  const reclaimableBytes = summary?.total_reclaimable_bytes ?? 0;
  const totalFreedBytes = summary?.history.total_freed_bytes ?? 0;
  const totalFreedCount = summary?.history.total_freed_count ?? 0;
  const recentHistory = summary?.history.recent.slice(0, 5) ?? [];
  const disconnectedVolumes = summary?.disconnected_volumes ?? [];

  const dupStat = summary?.categories.duplicates ?? EMPTY_STAT;
  const simStat = summary?.categories.similars ?? EMPTY_STAT;
  const blurryStat = summary?.categories.blurry ?? EMPTY_STAT;
  const screenshotStat = summary?.categories.screenshots ?? EMPTY_STAT;
  const largeStat = summary?.categories.large ?? EMPTY_STAT;
  const binStat = summary?.categories.bin ?? EMPTY_STAT;

  const dupGroups = dupStat.group_count ?? dupStat.count;
  const simGroups = simStat.group_count ?? simStat.count;

  const ringSize = 132;
  const ringStroke = 10;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const reclaimRatio = Math.max(
    0,
    Math.min(1, reclaimableBytes / Math.max(1, libraryBytes))
  );
  const ringDashOffset = ringCircumference * (1 - reclaimRatio);

  const renderThumbnails = (photoIds: number[]) => {
    const ids = photoIds.slice(0, 3);
    if (ids.length === 0) {
      return (
        <div className="flex items-center gap-1.5 mt-3">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="w-11 h-11 rounded-lg bg-[#141416] border border-white/[0.05] shrink-0"
            />
          ))}
          <span className="text-[11px] text-[#636366] ml-1.5 truncate">
            {t.overview.emptyCategoryHint}
          </span>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-1.5 mt-3">
        {ids.map((id) => (
          <img
            key={id}
            src={
              apiBase ? `${apiBase}/photos/${id}/thumbnail?size=160` : undefined
            }
            alt=""
            loading="lazy"
            decoding="async"
            className="w-11 h-11 rounded-lg object-cover bg-[#141416] border border-white/[0.08] shrink-0"
          />
        ))}
      </div>
    );
  };

  return (
    <div className="h-screen w-screen bg-[#161618] text-[#F2F2F7] flex flex-col overflow-hidden select-none">
      {/* Header */}
      <header
        data-tauri-drag-region
        className={`h-[46px] ${
          isWindows ? "pl-5" : "pl-[80px]"
        } pr-4 bg-[#1C1C1E] border-b border-white/[0.07] flex items-center justify-between gap-3 shrink-0`}
      >
        <div
          data-tauri-drag-region
          className="flex items-center gap-2 pointer-events-none"
        >
          <img
            src="/logo.png"
            alt="UniPhoto"
            className="w-5 h-5 rounded-[5px] object-contain"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
          <span className="text-[13px] font-semibold tracking-tight text-[#F2F2F7]">
            UniPhoto
          </span>
        </div>

        <div className="flex items-center gap-2">
          {updateInfo?.hasUpdate && (
            <button
              type="button"
              onClick={onOpenUpdateModal}
              className="bg-[#0A84FF]/15 hover:bg-[#0A84FF]/25 border border-[#0A84FF]/35 text-[#64D2FF] text-[12px] px-2.5 py-1 rounded-[7px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#30D158] shrink-0" />
              <span>{t.update.badgeAvailable(updateInfo.latestVersion)}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onScanOther}
            className="lg-btn text-[#E5E5EA] hover:text-white text-[12px] px-2.5 py-1 rounded-full font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <IconFolder className="w-[14px] h-[14px] text-[#0A84FF]" />
            <span>{t.overview.btnScanOther}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadSummary(true)}
            disabled={isRefreshing}
            title={t.overview.btnRefresh}
            aria-label={t.overview.btnRefresh}
            className="lg-btn text-[#E5E5EA] hover:text-white p-1.5 rounded-full inline-flex items-center justify-center transition-colors disabled:opacity-60 cursor-pointer"
          >
            <IconRefresh
              className={`w-[14px] h-[14px] ${
                isRefreshing ? "animate-spin" : ""
              }`}
            />
          </button>
          <button
            type="button"
            onClick={onOpenTutorial}
            title={t.tutorial.btnOpenTutorialTooltip}
            className="lg-btn text-[#E5E5EA] hover:text-white text-[12px] px-2.5 py-1 rounded-full font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <IconQuestionCircle className="w-[14px] h-[14px] text-[#0A84FF]" />
            <span>{t.tutorial.btnOpenTutorial}</span>
          </button>
          <LanguageSwitcher compact />
        </div>
      </header>

      {/* Disconnected Volumes Notice */}
      {disconnectedVolumes.length > 0 && (
        <div className="px-6 py-2 bg-[#FFD60A]/[0.08] border-b border-[#FFD60A]/25 flex items-center gap-2 text-[12px] text-[#FFD60A] shrink-0">
          <IconWarning className="w-4 h-4 shrink-0" />
          <span className="truncate">
            {t.overview.disconnectedVolumesNotice(
              disconnectedVolumes.join(", ")
            )}
          </span>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-5xl mx-auto flex flex-col gap-5">
          {/* Hero Row */}
          <section className="lg-card rounded-[22px] p-5 flex flex-col sm:flex-row items-center gap-6">
            {/* Circular SVG Ring */}
            <div className="relative shrink-0 flex items-center justify-center">
              <svg
                width={ringSize}
                height={ringSize}
                viewBox={`0 0 ${ringSize} ${ringSize}`}
                className="-rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth={ringStroke}
                />
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringRadius}
                  fill="none"
                  stroke="#0A84FF"
                  strokeWidth={ringStroke}
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  className="transition-[stroke-dashoffset] duration-500 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                <span className="text-[17px] font-semibold tracking-tight text-[#F2F2F7] tabular-nums leading-tight">
                  {isLoading && !summary ? "—" : formatBytes(reclaimableBytes)}
                </span>
                <span className="text-[11px] text-[#8E8E93] mt-0.5">
                  {t.overview.heroReclaimable}
                </span>
              </div>
            </div>

            {/* Summary Column */}
            <div className="flex-1 min-w-0 flex flex-col items-center sm:items-start text-center sm:text-left gap-3">
              <div>
                <h1 className="text-[18px] font-semibold tracking-tight text-[#F2F2F7]">
                  {t.overview.title}
                </h1>
                <div className="mt-2 flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-1.5 text-[12.5px]">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[#8E8E93]">
                      {t.overview.heroLibrary}:
                    </span>
                    <span className="font-medium text-[#E5E5EA] tabular-nums">
                      {t.overview.countItems(libraryCount)} •{" "}
                      {formatBytes(libraryBytes)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[#8E8E93]">
                      {t.overview.heroTotalFreed}:
                    </span>
                    <span className="font-medium text-[#30D158] tabular-nums">
                      {formatBytes(totalFreedBytes)} •{" "}
                      {t.overview.countItems(totalFreedCount)}
                    </span>
                  </div>
                </div>
              </div>

            </div>
          </section>

          {/* 6-Card Category Grid */}
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {/* 1. Duplicates */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpenResults("duplicates")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenResults("duplicates");
                }
              }}
              className="group lg-card lg-card-i rounded-[20px] p-4 flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#0A84FF]/14 border border-[#0A84FF]/25 text-[#0A84FF] flex items-center justify-center shrink-0">
                      <IconDuplicates className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-[14px] font-semibold text-[#F2F2F7] truncate">
                        {t.overview.catDuplicatesTitle}
                      </h2>
                      <p className="text-[11.5px] text-[#8E8E93] tabular-nums">
                        {t.overview.countGroups(dupGroups)} •{" "}
                        {formatBytes(dupStat.reclaimable_bytes)}
                      </p>
                    </div>
                  </div>
                  <IconChevronRight className="w-4 h-4 text-[#636366] group-hover:text-[#AEAEB2] shrink-0 mt-1 transition-colors" />
                </div>
                <p className="text-[11.5px] text-[#8E8E93] mt-2 line-clamp-1">
                  {t.overview.catDuplicatesDesc}
                </p>
              </div>
              {renderThumbnails(dupStat.preview_photo_ids)}
            </div>

            {/* 2. Similar */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpenResults("similars")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenResults("similars");
                }
              }}
              className="group lg-card lg-card-i rounded-[20px] p-4 flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#5E5CE6]/16 border border-[#5E5CE6]/30 text-[#BF5AF2] flex items-center justify-center shrink-0">
                      <IconSimilars className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-[14px] font-semibold text-[#F2F2F7] truncate">
                        {t.overview.catSimilarsTitle}
                      </h2>
                      <p className="text-[11.5px] text-[#8E8E93] tabular-nums">
                        {t.overview.countGroups(simGroups)} •{" "}
                        {formatBytes(simStat.reclaimable_bytes)}
                      </p>
                    </div>
                  </div>
                  {simGroups === 0 ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRunAiCluster();
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-full lg-btn text-[11px] font-medium text-[#E5E5EA] shrink-0 transition-colors cursor-pointer"
                    >
                      <IconSparkles className="w-3 h-3 text-[#BF5AF2]" />
                      <span>{t.overview.btnFindSimilar}</span>
                    </button>
                  ) : (
                    <IconChevronRight className="w-4 h-4 text-[#636366] group-hover:text-[#AEAEB2] shrink-0 mt-1 transition-colors" />
                  )}
                </div>
                <p className="text-[11.5px] text-[#8E8E93] mt-2 line-clamp-1">
                  {t.overview.catSimilarsDesc}
                </p>
              </div>
              {renderThumbnails(simStat.preview_photo_ids)}
            </div>

            {/* 3. Blurry */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpenResults("blurry")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenResults("blurry");
                }
              }}
              className="group lg-card lg-card-i rounded-[20px] p-4 flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#FF9F0A]/15 border border-[#FF9F0A]/28 text-[#FF9F0A] flex items-center justify-center shrink-0">
                      <IconBlur className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-[14px] font-semibold text-[#F2F2F7] truncate">
                        {t.overview.catBlurryTitle}
                      </h2>
                      <p className="text-[11.5px] text-[#8E8E93] tabular-nums">
                        {t.overview.countItems(blurryStat.count)} •{" "}
                        {formatBytes(blurryStat.bytes)}
                      </p>
                    </div>
                  </div>
                  <IconChevronRight className="w-4 h-4 text-[#636366] group-hover:text-[#AEAEB2] shrink-0 mt-1 transition-colors" />
                </div>
                <p className="text-[11.5px] text-[#8E8E93] mt-2 line-clamp-1">
                  {t.overview.catBlurryDesc}
                </p>
              </div>
              {renderThumbnails(blurryStat.preview_photo_ids)}
            </div>

            {/* 4. Screenshots */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpenResults("screenshots")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenResults("screenshots");
                }
              }}
              className="group lg-card lg-card-i rounded-[20px] p-4 flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#64D2FF]/14 border border-[#64D2FF]/25 text-[#64D2FF] flex items-center justify-center shrink-0">
                      <IconScreenshot className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-[14px] font-semibold text-[#F2F2F7] truncate">
                        {t.overview.catScreenshotsTitle}
                      </h2>
                      <p className="text-[11.5px] text-[#8E8E93] tabular-nums">
                        {t.overview.countItems(screenshotStat.count)} •{" "}
                        {formatBytes(screenshotStat.bytes)}
                      </p>
                    </div>
                  </div>
                  <IconChevronRight className="w-4 h-4 text-[#636366] group-hover:text-[#AEAEB2] shrink-0 mt-1 transition-colors" />
                </div>
                <p className="text-[11.5px] text-[#8E8E93] mt-2 line-clamp-1">
                  {t.overview.catScreenshotsDesc}
                </p>
              </div>
              {renderThumbnails(screenshotStat.preview_photo_ids)}
            </div>

            {/* 5. Videos & Large Files */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpenResults("large")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenResults("large");
                }
              }}
              className="group lg-card lg-card-i rounded-[20px] p-4 flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#30D158]/14 border border-[#30D158]/25 text-[#30D158] flex items-center justify-center shrink-0">
                      <IconVideo className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-[14px] font-semibold text-[#F2F2F7] truncate">
                        {t.overview.catLargeTitle}
                      </h2>
                      <p className="text-[11.5px] text-[#8E8E93] tabular-nums">
                        {t.overview.countItems(largeStat.count)} •{" "}
                        {formatBytes(largeStat.bytes)}
                      </p>
                    </div>
                  </div>
                  <IconChevronRight className="w-4 h-4 text-[#636366] group-hover:text-[#AEAEB2] shrink-0 mt-1 transition-colors" />
                </div>
                <p className="text-[11.5px] text-[#8E8E93] mt-2 line-clamp-1">
                  {t.overview.catLargeDesc}
                </p>
              </div>
              {renderThumbnails(largeStat.preview_photo_ids)}
            </div>

            {/* 6. Bin */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpenResults("bin")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenResults("bin");
                }
              }}
              className="group lg-card lg-card-i rounded-[20px] p-4 flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#FF453A]/14 border border-[#FF453A]/25 text-[#FF6961] flex items-center justify-center shrink-0">
                      <IconBinTray className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-[14px] font-semibold text-[#F2F2F7] truncate">
                        {t.overview.catBinTitle}
                      </h2>
                      <p className="text-[11.5px] text-[#8E8E93] tabular-nums">
                        {t.overview.countItems(binStat.count)} •{" "}
                        {formatBytes(binStat.bytes)}
                      </p>
                    </div>
                  </div>
                  <IconChevronRight className="w-4 h-4 text-[#636366] group-hover:text-[#AEAEB2] shrink-0 mt-1 transition-colors" />
                </div>
                <p className="text-[11.5px] text-[#8E8E93] mt-2 line-clamp-1">
                  {t.overview.catBinDesc}
                </p>
              </div>
              {renderThumbnails(binStat.preview_photo_ids)}
            </div>
          </section>

          {/* Cleanup History */}
          <section className="lg-card rounded-[22px] p-4">
            <h2 className="text-[13px] font-semibold text-[#F2F2F7] mb-2.5">
              {t.overview.historyTitle}
            </h2>
            {recentHistory.length === 0 ? (
              <p className="text-[12px] text-[#8E8E93]">
                {t.overview.historyEmpty}
              </p>
            ) : (
              <ul className="divide-y divide-white/[0.06]">
                {recentHistory.map((item, idx) => (
                  <li
                    key={item.id ?? `${item.created_at}-${idx}`}
                    className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-[12px]"
                  >
                    <span className="text-[#AEAEB2] truncate">
                      {formatHistoryDate(item.created_at, lang)}
                    </span>
                    <span className="text-[#E5E5EA] font-medium tabular-nums shrink-0">
                      {t.overview.historyEntry(
                        item.photo_count,
                        formatBytes(item.freed_bytes)
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Footer */}
          <footer className="pb-2 pt-1 text-center">
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#636366]">
              <span className="tabular-nums">v{appVersion}</span>
              <span aria-hidden="true">•</span>
              <button
                type="button"
                disabled={isCheckingUpdate}
                onClick={onManualCheckUpdate}
                className="text-[#8E8E93] hover:text-[#F2F2F7] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {isCheckingUpdate
                  ? t.update.checkingUpdate
                  : t.update.btnCheckUpdate}
              </button>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
}
