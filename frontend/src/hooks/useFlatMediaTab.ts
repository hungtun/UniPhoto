import { type MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  type CategorySort,
  type PhotoItem,
  fetchBinApi,
  fetchCategoryApi,
} from "../api/PhotoApi";
import { type SidebarFilter } from "../utils/photoHelpers";

export type FlatSidebarTab = "blurry" | "screenshots" | "large" | "bin";

export function isFlatSidebarFilter(
  filter: SidebarFilter
): filter is FlatSidebarTab {
  return (
    filter === "blurry" ||
    filter === "screenshots" ||
    filter === "large" ||
    filter === "bin"
  );
}

export interface UseFlatMediaTabOptions {
  activeTab: SidebarFilter;
  refreshVersion?: number;
  onBinCountChange?: (count: number) => void;
  onError?: (err: unknown) => void;
}

export interface UseFlatMediaTabResult {
  items: PhotoItem[];
  totalCount: number;
  totalBytes: number;
  disconnectedVolumes: string[];
  sort: CategorySort;
  setSort: React.Dispatch<React.SetStateAction<CategorySort>>;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  reload: (options?: { keepSelection?: boolean; sync?: boolean }) => Promise<void>;
  selectedIds: Set<number>;
  setSelectedIds: React.Dispatch<React.SetStateAction<Set<number>>>;
  toggleSelect: (id: number, e?: MouseEvent) => void;
  selectAllLoaded: () => void;
  clearSelection: () => void;
}

const PAGE_SIZE = 100;

export function useFlatMediaTab({
  activeTab,
  refreshVersion = 0,
  onBinCountChange,
  onError,
}: UseFlatMediaTabOptions): UseFlatMediaTabResult {
  const isFlat = isFlatSidebarFilter(activeTab);

  const [items, setItems] = useState<PhotoItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalBytes, setTotalBytes] = useState<number>(0);
  const [disconnectedVolumes, setDisconnectedVolumes] = useState<string[]>([]);
  const [sort, setSort] = useState<CategorySort>("size");
  const [isLoading, setIsLoading] = useState<boolean>(isFlat);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());

  const mountedRef = useRef<boolean>(true);
  const seqRef = useRef<number>(0);
  const loadingMoreRef = useRef<boolean>(false);

  const onBinCountChangeRef = useRef(onBinCountChange);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onBinCountChangeRef.current = onBinCountChange;
  }, [onBinCountChange]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchPage = useCallback(
    async (
      tab: FlatSidebarTab,
      offset: number,
      currentSort: CategorySort,
      sync = false
    ) => {
      if (tab === "bin") {
        return fetchBinApi(PAGE_SIZE, offset, sync);
      }
      return fetchCategoryApi(tab, PAGE_SIZE, offset, currentSort, sync);
    },
    []
  );

  const loadFirstPage = useCallback(
    async (
      tab: FlatSidebarTab,
      currentSort: CategorySort,
      keepSelection: boolean,
      sync = false
    ) => {
      const seq = ++seqRef.current;
      loadingMoreRef.current = false;
      setIsLoadingMore(false);
      setIsLoading(true);
      if (!keepSelection) {
        setSelectedIds(new Set());
      }

      try {
        const res = await fetchPage(tab, 0, currentSort, sync);
        if (!mountedRef.current || seq !== seqRef.current) return;

        setItems(res.items);
        setTotalCount(res.total_count);
        setTotalBytes(res.total_bytes);
        setDisconnectedVolumes(res.disconnected_volumes ?? []);

        if (tab === "bin") {
          onBinCountChangeRef.current?.(res.total_count);
        }

        if (keepSelection) {
          const loadedIds = new Set(res.items.map((item) => item.id));
          setSelectedIds((prev) => {
            if (prev.size === 0) return prev;
            const next = new Set<number>();
            for (const id of prev) {
              if (loadedIds.has(id)) {
                next.add(id);
              }
            }
            return next;
          });
        }
      } catch (err) {
        if (!mountedRef.current || seq !== seqRef.current) return;
        onErrorRef.current?.(err);
      } finally {
        if (mountedRef.current && seq === seqRef.current) {
          setIsLoading(false);
        }
      }
    },
    [fetchPage]
  );

  const effectiveSort: CategorySort = activeTab === "bin" ? "size" : sort;

  useEffect(() => {
    if (!isFlatSidebarFilter(activeTab)) {
      seqRef.current += 1;
      loadingMoreRef.current = false;
      setItems([]);
      setTotalCount(0);
      setTotalBytes(0);
      setDisconnectedVolumes([]);
      setSelectedIds(new Set());
      setIsLoading(false);
      setIsLoadingMore(false);
      return;
    }

    void loadFirstPage(activeTab, effectiveSort, false, false);
  }, [activeTab, effectiveSort, refreshVersion, loadFirstPage]);

  const reload = useCallback(
    async (options?: { keepSelection?: boolean; sync?: boolean }) => {
      if (!isFlatSidebarFilter(activeTab)) return;
      await loadFirstPage(
        activeTab,
        effectiveSort,
        Boolean(options?.keepSelection),
        Boolean(options?.sync)
      );
    },
    [activeTab, effectiveSort, loadFirstPage]
  );

  const loadMore = useCallback(async () => {
    if (
      !isFlatSidebarFilter(activeTab) ||
      isLoading ||
      loadingMoreRef.current ||
      items.length >= totalCount
    ) {
      return;
    }

    const seq = seqRef.current;
    loadingMoreRef.current = true;
    setIsLoadingMore(true);

    try {
      const res = await fetchPage(activeTab, items.length, effectiveSort, false);
      if (!mountedRef.current || seq !== seqRef.current) return;

      setItems((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const nextItems = res.items.filter((p) => !seen.has(p.id));
        return [...prev, ...nextItems];
      });
      setTotalCount(res.total_count);
      setTotalBytes(res.total_bytes);
      setDisconnectedVolumes(res.disconnected_volumes ?? []);

      if (activeTab === "bin") {
        onBinCountChangeRef.current?.(res.total_count);
      }
    } catch (err) {
      if (!mountedRef.current || seq !== seqRef.current) return;
      onErrorRef.current?.(err);
    } finally {
      if (mountedRef.current && seq === seqRef.current) {
        loadingMoreRef.current = false;
        setIsLoadingMore(false);
      }
    }
  }, [activeTab, effectiveSort, fetchPage, isLoading, items.length, totalCount]);

  const toggleSelect = useCallback((id: number, e?: MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const selectAllLoaded = useCallback(() => {
    setSelectedIds(new Set(items.map((item) => item.id)));
  }, [items]);

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  return {
    items,
    totalCount,
    totalBytes,
    disconnectedVolumes,
    sort,
    setSort,
    isLoading,
    isLoadingMore,
    hasMore: items.length < totalCount,
    loadMore,
    reload,
    selectedIds,
    setSelectedIds,
    toggleSelect,
    selectAllLoaded,
    clearSelection,
  };
}
