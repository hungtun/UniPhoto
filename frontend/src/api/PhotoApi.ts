import { invoke } from "@tauri-apps/api/core";
import { getInitialLanguage, getTranslations } from "../i18n/translations";
import { isWindowsPlatform } from "../utils/platform";

const DEFAULT_API_BASE = "http://127.0.0.1:8000/api/v1";
let cachedApiBase: string | null = null;
let resolvingApiBasePromise: Promise<string> | null = null;

export async function resolveApiBase(): Promise<string> {
  if (cachedApiBase) {
    return cachedApiBase;
  }
  if (!resolvingApiBasePromise) {
    resolvingApiBasePromise = (async () => {
      try {
        const url = await invoke<string>("get_backend_url");
        if (typeof url === "string" && url.trim().length > 0) {
          cachedApiBase = url.trim().replace(/\/+$/, "");
          return cachedApiBase;
        }
      } catch {
        // Fallback when running outside Tauri runtime (e.g. plain browser dev)
      }
      cachedApiBase = DEFAULT_API_BASE;
      return cachedApiBase;
    })();
  }
  return resolvingApiBasePromise;
}

function apiText() {
  return getTranslations(getInitialLanguage(), isWindowsPlatform()).api;
}

export interface PhotoItem {
  id: number;
  file_name: string;
  folder_name: string;
  file_path: string;
  file_size: number;
  width: number | null;
  height: number | null;
  timestamp: string | null;
  status: "keep" | "exact_duplicate" | "delete";
  is_best: boolean;
  quality_score: number | null;
  sharpness_score: number | null;
  exposure_score: number | null;
  contrast_score: number | null;
  aesthetic_score: number | null;
  composition_score: number | null;
  face_score: number | null;
  tilt_angle: number | null;
  has_closed_eyes: boolean | null;
  aesthetic_tags: string[];
  thumbnail_url: string;
  media_url?: string;
  media_type?: "image" | "video";
  is_screenshot?: boolean;
  blur_score?: number | null;
  duration_seconds?: number | null;
  in_bin?: boolean;
}

export type MediaCategory = "blurry" | "screenshots" | "large" | "all";
export type CategorySort = "size" | "newest" | "oldest";

export interface SummaryCategoryStat {
  count: number;
  group_count?: number;
  bytes: number;
  reclaimable_bytes: number;
  preview_photo_ids: number[];
}

export interface CleanupHistoryEntry {
  id?: number;
  created_at: string;
  photo_count: number;
  freed_bytes: number;
}

export interface LibrarySummaryResponse {
  library: {
    count: number;
    bytes: number;
  };
  total_reclaimable_bytes: number;
  disconnected_volumes: string[];
  categories: {
    duplicates: SummaryCategoryStat;
    similars: SummaryCategoryStat;
    blurry: SummaryCategoryStat;
    screenshots: SummaryCategoryStat;
    large: SummaryCategoryStat;
    bin: SummaryCategoryStat;
  };
  history: {
    total_freed_bytes: number;
    total_freed_count: number;
    recent: CleanupHistoryEntry[];
  };
}

export interface CategoryListResponse {
  kind: string;
  total_count: number;
  total_bytes: number;
  disconnected_volumes: string[];
  items: PhotoItem[];
}

export interface BinListResponse {
  total_count: number;
  total_bytes: number;
  disconnected_volumes: string[];
  items: PhotoItem[];
}

export interface BinAddResponse {
  count: number;
  bytes: number;
}

export interface BinRestoreResponse {
  count: number;
}

export interface CleanupItemResult {
  id: number;
  file_name: string;
  ok: boolean;
  error: string | null;
}

export interface EmptyBinResponse {
  deleted_count: number;
  freed_bytes: number;
  failed_count: number;
  results: CleanupItemResult[];
}

export interface ClusterGroup {
  cluster_id: number;
  best_photo_id: number | null;
  photo_count: number;
  has_aesthetic_scores: boolean;
  photos: PhotoItem[];
}

export interface ScanResponse {
  message: string;
  total_found: number;
  new_added: number;
  exact_duplicates: number;
  already_indexed: number;
  duration_seconds: number;
  cancelled?: boolean;
}

export interface ClusterResponse {
  message: string;
  photos_processed: number;
  clusters_created: number;
  duration_seconds: number;
  cancelled?: boolean;
}

export interface AestheticScoreResponse {
  message: string;
  clusters_scored: number;
  photos_scored: number;
  best_changed_count: number;
  duration_seconds: number;
  cancelled?: boolean;
}

export interface DeleteMultipleResponse {
  message: string;
  deleted_count: number;
  freed_bytes: number;
}

export interface ClusterListResponse {
  total_clusters: number;
  total_bytes?: number;
  total_photos?: number;
  disconnected_volumes?: string[];
  items: ClusterGroup[];
}

export interface DuplicateGroup {
  group_index: number;
  phash: string;
  best_photo_id: number | null;
  total_photos: number;
  duplicate_count: number;
  photos: PhotoItem[];
}

export interface DuplicateListResponse {
  total_groups: number;
  total_bytes?: number;
  total_photos?: number;
  disconnected_volumes?: string[];
  items: DuplicateGroup[];
}

export interface ScanProgressState {
  phase:
    | "idle"
    | "scanning"
    | "clustering"
    | "aesthetic_scoring"
    | "cancelled"
    | "done";
  current: number;
  total: number;
  percent: number;
  current_file: string;
  new_added: number;
  exact_duplicates: number;
  already_indexed: number;
  cancel_requested?: boolean;
}

export async function checkBackendHealthApi(): Promise<boolean> {
  const base = await resolveApiBase();
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), 1200);
  try {
    const res = await fetch(`${base}/health`, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export async function fetchScanProgressApi(): Promise<ScanProgressState> {
  const base = await resolveApiBase();
  const res = await fetch(`${base}/scan/progress`);
  if (!res.ok) throw new Error(apiText().errProgress);
  return res.json();
}

export async function cancelScanApi(): Promise<{
  message: string;
  cancel_requested: boolean;
}> {
  const base = await resolveApiBase();
  const res = await fetch(`${base}/scan/cancel`, {
    method: "POST",
  });
  if (!res.ok) {
    let detail = "";
    try {
      const err = await res.json();
      detail = err.detail || "";
    } catch {
      // Ignore non-JSON error responses
    }
    throw new Error(detail || apiText().errCancelScan);
  }
  return res.json();
}

export async function scanDirectoryApi(
  folderPath: string
): Promise<ScanResponse> {
  const base = await resolveApiBase();
  const res = await fetch(`${base}/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folder_path: folderPath }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || apiText().errScan);
  }
  return res.json();
}

export async function clusterPhotosApi(
  similarityThreshold = 0.85
): Promise<ClusterResponse> {
  const base = await resolveApiBase();
  const res = await fetch(`${base}/cluster`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      batch_size: 16,
      similarity_threshold: similarityThreshold,
    }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || apiText().errCluster);
  }
  return res.json();
}

export async function scoreClusterAestheticsApi(): Promise<AestheticScoreResponse> {
  const base = await resolveApiBase();
  const res = await fetch(`${base}/cluster/aesthetic-score`, {
    method: "POST",
  });
  if (!res.ok) {
    let detail = "";
    try {
      const err = await res.json();
      detail = err.detail || "";
    } catch {
      // Ignore non-JSON error responses
    }
    throw new Error(detail || apiText().errAesthetic);
  }
  return res.json();
}

export async function fetchClustersApi(
  limit = 100,
  offset = 0,
  sync = false
): Promise<ClusterListResponse> {
  const base = await resolveApiBase();
  const res = await fetch(
    `${base}/photos/clusters?limit=${limit}&offset=${offset}${
      sync ? "&sync=true" : ""
    }`
  );
  if (!res.ok) throw new Error(apiText().errLoadClusters);
  return res.json();
}

export async function fetchDuplicatesApi(
  limit = 100,
  offset = 0,
  sync = false
): Promise<DuplicateListResponse> {
  const base = await resolveApiBase();
  const res = await fetch(
    `${base}/photos/duplicates?limit=${limit}&offset=${offset}${
      sync ? "&sync=true" : ""
    }`
  );
  if (!res.ok) throw new Error(apiText().errLoadDuplicates);
  return res.json();
}

export async function rescorePhotosApi() {
  const base = await resolveApiBase();
  const res = await fetch(`${base}/photos/rescore`, { method: "POST" });
  if (!res.ok) throw new Error(apiText().errRescore);
  return res.json();
}

export async function openPhotoOnMacApi(
  photoId: number,
  mode: "preview" | "finder" = "preview"
) {
  const base = await resolveApiBase();
  await fetch(`${base}/photos/${photoId}/open?mode=${mode}`, {
    method: "POST",
  });
}

export async function openMultiplePhotosOnMacApi(photoIds: number[]) {
  const base = await resolveApiBase();
  await fetch(`${base}/photos/open-multiple`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ photo_ids: photoIds }),
  });
}

export async function deletePhotoApi(photoId: number) {
  const base = await resolveApiBase();
  const res = await fetch(`${base}/photos/${photoId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || apiText().errDeletePhoto);
  }
  return res.json();
}

export async function deleteMultiplePhotosApi(
  photoIds: number[]
): Promise<DeleteMultipleResponse> {
  const base = await resolveApiBase();
  const res = await fetch(`${base}/photos/delete-multiple`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ photo_ids: photoIds }),
  });
  if (!res.ok) {
    let detail = "";
    try {
      const err = await res.json();
      detail = err.detail || "";
    } catch {
      // Ignore non-JSON error responses
    }
    throw new Error(detail || apiText().errDeleteMultiple);
  }
  return res.json();
}

export async function resetDatabaseApi() {
  const base = await resolveApiBase();
  const res = await fetch(`${base}/photos/reset`, { method: "POST" });
  if (!res.ok) throw new Error(apiText().errResetDb);
  return res.json();
}

async function readErrorDetail(res: Response): Promise<string> {
  try {
    const err = await res.json();
    return typeof err?.detail === "string" ? err.detail : "";
  } catch {
    return "";
  }
}

export async function fetchLibrarySummaryApi(
  sync = false
): Promise<LibrarySummaryResponse> {
  const base = await resolveApiBase();
  const res = await fetch(
    `${base}/photos/summary${sync ? "?sync=true" : ""}`,
    { cache: "no-store" }
  );
  if (!res.ok) {
    const detail = await readErrorDetail(res);
    throw new Error(detail || apiText().errSummary);
  }
  return res.json();
}

export async function fetchCategoryApi(
  kind: MediaCategory,
  limit = 100,
  offset = 0,
  sort: CategorySort = "size",
  sync = false
): Promise<CategoryListResponse> {
  const base = await resolveApiBase();
  const res = await fetch(
    `${base}/photos/category/${kind}?limit=${limit}&offset=${offset}&sort=${sort}${
      sync ? "&sync=true" : ""
    }`,
    { cache: "no-store" }
  );
  if (!res.ok) {
    const detail = await readErrorDetail(res);
    throw new Error(detail || apiText().errCategory);
  }
  return res.json();
}

export async function fetchBinApi(
  limit = 100,
  offset = 0,
  sync = false
): Promise<BinListResponse> {
  const base = await resolveApiBase();
  const res = await fetch(
    `${base}/photos/bin?limit=${limit}&offset=${offset}${
      sync ? "&sync=true" : ""
    }`,
    { cache: "no-store" }
  );
  if (!res.ok) {
    const detail = await readErrorDetail(res);
    throw new Error(detail || apiText().errBinLoad);
  }
  return res.json();
}

export async function addToBinApi(
  photoIds: number[]
): Promise<BinAddResponse> {
  const base = await resolveApiBase();
  const res = await fetch(`${base}/photos/bin/add`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ photo_ids: photoIds }),
  });
  if (!res.ok) {
    const detail = await readErrorDetail(res);
    throw new Error(detail || apiText().errBinAdd);
  }
  return res.json();
}

export async function restoreFromBinApi(
  photoIds: number[],
  all = false
): Promise<BinRestoreResponse> {
  const base = await resolveApiBase();
  const res = await fetch(`${base}/photos/bin/restore`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ photo_ids: photoIds, all }),
  });
  if (!res.ok) {
    const detail = await readErrorDetail(res);
    throw new Error(detail || apiText().errBinRestore);
  }
  return res.json();
}

export async function emptyBinApi(
  photoIds?: number[]
): Promise<EmptyBinResponse> {
  const base = await resolveApiBase();
  const res = await fetch(`${base}/photos/bin/empty`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(photoIds !== undefined ? { photo_ids: photoIds } : {}),
  });
  if (!res.ok) {
    const detail = await readErrorDetail(res);
    throw new Error(detail || apiText().errBinEmpty);
  }
  return res.json();
}
