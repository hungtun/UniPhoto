import { isWindowsPlatform } from "../utils/platform";

export type Language = "vi" | "en";

export const STORAGE_KEY = "uniphoto_lang";

export type CanonicalAestheticTag =
  | "eyes_closed"
  | "face_blurry"
  | "tilted_horizon"
  | "edge_subject"
  | "eyes_open_sharp"
  | "level_horizon"
  | "rule_of_thirds";

export function getInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "vi" || saved === "en") {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return "vi";
}

function stripLeadingV(version: string): string {
  return version.trim().replace(/^[vV]/, "");
}

function createViTranslations(isWindows: boolean) {
  return {
    app: {
      windowTitle: "UniPhoto — Tìm & Dọn dẹp Ảnh trùng lặp",
      dialogPickFolderTitle: "Chọn thư mục ảnh cần quét",
      switchLangTooltip: "Switch to English",
      bootingBadge: "Đang khởi động",
      bootTimeoutBadge: "Chưa kết nối",
      bootingTitle: "Đang khởi động bộ xử lý ảnh UniPhoto...",
      bootingSubtitle: isWindows
        ? "Đang nạp dịch vụ phân tích ảnh ngoại tuyến trên máy tính của bạn, vui lòng đợi trong giây lát."
        : "Đang nạp dịch vụ phân tích ảnh ngoại tuyến trên máy Mac của bạn, vui lòng đợi trong giây lát.",
      bootTimeoutDesc:
        "Chưa thể kết nối tới dịch vụ xử lý ảnh nền sau thời gian chờ. Vui lòng thử kết nối lại.",
      btnRetryConnect: "Thử kết nối lại",
      phaseResetting: "Đang làm mới danh sách...",
      phaseScanningDups:
        "Đang kiểm tra thư mục và tìm các bức ảnh trùng nhau...",
      phaseClusteringAi:
        "Đang phân tích và gom nhóm các bức ảnh có góc chụp tương tự...",
      phaseScoringAesthetics:
        "Đang chấm điểm thẩm mỹ & chất lượng (khuôn mặt, mắt nhắm, góc máy, độ nét)...",
      groupFallback: (index: number) => `Nhóm #${index}`,
      errScan: "Có lỗi xảy ra khi quét thư mục",
      errCluster: "Lỗi khi tìm ảnh tương tự",
      errAesthetic: "Lỗi khi chấm điểm thẩm mỹ ảnh tương tự",
      alertNoSelection: "Bạn chưa chọn bức ảnh nào để chuyển vào Thùng rác.",
      confirmCleanupTitle: "Chuyển ảnh đã chọn vào Thùng rác?",
      confirmCleanup: (count: number, size: string) =>
        isWindows
          ? `Chuyển ${count} ảnh đã chọn (${size}) vào Thùng rác? Bạn có thể khôi phục lại từ Thùng rác bất cứ lúc nào.`
          : `Chuyển ${count} ảnh đã chọn (${size}) vào Thùng rác macOS? Bạn có thể khôi phục lại từ Thùng rác bất cứ lúc nào.`,
      btnConfirmMoveTrash: "Chuyển vào Thùng rác",
      btnCancel: "Hủy",
      toastTrashedSuccess: (count: number, size: string) =>
        `Đã chuyển ${count} ảnh vào Thùng rác • Giải phóng ${size}`,
      toastAestheticSuccess: (count: number) =>
        `Đã chấm điểm thẩm mỹ cho ${count} ảnh tương tự`,
      toastCancelled:
        "Đã dừng tác vụ theo yêu cầu • Đã lưu các kết quả vừa xử lý",
      toastDismiss: "Đóng thông báo",
      errCleanup: "Lỗi khi chuyển ảnh vào Thùng rác",
      toastBinnedSuccess: (count: number, size: string) =>
        `Đã chuyển ${count} mục vào Thùng chờ • ${size}`,
      toastRestoredSuccess: (count: number) =>
        `Đã khôi phục ${count} mục khỏi Thùng chờ`,
      toastBinEmptiedSuccess: (count: number, size: string) =>
        isWindows
          ? `Đã chuyển ${count} mục vào Recycle Bin • Giải phóng ${size}`
          : `Đã chuyển ${count} mục vào Thùng rác • Giải phóng ${size}`,
      errBinEmpty: "Lỗi khi dọn sạch Thùng chờ",
    },
    api: {
      errProgress: "Không thể đọc tiến độ",
      errScan: "Lỗi khi quét thư mục",
      errCluster: "Lỗi khi gom cụm AI",
      errAesthetic: "Lỗi khi chấm điểm thẩm mỹ AI",
      errCancelScan: "Không thể gửi yêu cầu dừng tác vụ",
      errLoadClusters: "Không thể tải danh sách cụm ảnh AI",
      errLoadDuplicates: "Không thể tải danh sách ảnh trùng",
      errRescore: "Không thể chấm điểm lại chất lượng ảnh",
      errDeletePhoto: "Lỗi khi chuyển ảnh vào Thùng rác",
      errDeleteMultiple: "Lỗi khi chuyển các ảnh đã chọn vào Thùng rác",
      errResetDb: "Không thể làm sạch Database",
      errSummary: "Không thể tải tổng quan thư viện",
      errCategory: "Không thể tải danh sách mục này",
      errBinLoad: "Không thể tải Thùng chờ",
      errBinAdd: "Không thể chuyển các mục đã chọn vào Thùng chờ",
      errBinRestore: "Không thể khôi phục các mục khỏi Thùng chờ",
      errBinEmpty: "Không thể dọn sạch Thùng chờ",
    },
    home: {
      viewPreviousResults: (size: string) => `Xem kết quả cũ (${size})`,
      heroTitle: "Tìm & Dọn dẹp Ảnh trùng lặp",
      heroSubtitle: isWindows
        ? "Chọn thư mục ảnh trên máy tính để tự động tìm các bức ảnh bị trùng hoặc có góc chụp tương tự nhau, giải phóng dung lượng ổ cứng an toàn."
        : "Chọn thư mục ảnh trên máy Mac để tự động tìm các bức ảnh bị trùng hoặc có góc chụp tương tự nhau, giải phóng dung lượng ổ cứng an toàn.",
      pickFolderTitle: "Chọn thư mục ảnh",
      pickFolderHint: isWindows
        ? "Nhấn để duyệt trong Explorer hoặc kéo-thả thư mục vào đây"
        : "Nhấn để duyệt trong Finder hoặc kéo-thả thư mục vào đây",
      dropFolderActive: "Thả thư mục ảnh vào đây",
      selectedFolderLabel: "Thư mục đã chọn",
      changeFolderLink: "Đổi thư mục khác",
      optFindSimilar: "Tìm cả các ảnh có góc chụp tương tự",
      optClearOld: "Làm mới danh sách trước khi quét",
      btnStartScan: "Bắt đầu quét",
      btnPickAndScan: "Chọn thư mục & Quét",
      privacyFooter: isWindows
        ? "Mọi hình ảnh được xử lý trực tiếp và riêng tư ngay trên máy tính của bạn"
        : "Mọi hình ảnh được xử lý trực tiếp và riêng tư ngay trên máy Mac của bạn",
    },
    scanning: {
      badgeClustering: "Đang gom nhóm AI",
      badgeScanning: "Đang quét ảnh",
      badgeAesthetics: "Chấm thẩm mỹ",
      badgeCancelled: "Đang dừng",
      photoProgress: (current: number, total: number) =>
        `${current} / ${total} ảnh`,
      checkingFolder: "Đang kiểm tra thư mục...",
      checkingFile: (file: string) => `Đang xử lý: ${file}`,
      folderPrefix: (folder: string) => `Thư mục: ${folder}`,
      keptPhotos: "Ảnh giữ lại:",
      duplicatePhotos: "Ảnh trùng lặp:",
      btnCancelScan: "Dừng tác vụ",
      btnCancelling: "Đang dừng...",
    },
    results: {
      btnChangeFolder: "Đổi thư mục ảnh",
      btnRefresh: "Làm mới",
      navOverview: "Tổng quan",
      navBlurry: "Ảnh mờ",
      navScreenshots: "Ảnh chụp màn hình",
      navLarge: "Video & file nặng",
      navBin: "Thùng chờ",
      secStorage: "Lưu trữ",
      secDuplicates: "Ảnh trùng nhau",
      navAllDuplicates: "Ảnh trùng lặp",
      secSimilars: "Ảnh tương tự",
      navAllSimilars: "Ảnh tương tự",
      navSelected: "Đã chọn",
      selectedLabel: "Đã chọn",
      selectedCount: (count: number) => `${count} ảnh`,
      masterSubtitle: (groups: number, size: string) =>
        `${groups} nhóm • ${size}`,
      masterItemsSubtitle: (count: number, size: string) =>
        `${count} mục • ${size}`,
      groupPhotosCount: (count: number) => `${count} ảnh`,
      groupSelectedCount: (checked: number, total: number) =>
        `Đã chọn ${checked}/${total}`,
      btnAutoSelect: "Chọn tự động",
      btnAutoSelectTooltip: isWindows
        ? "Tự động chọn các ảnh trùng và giữ lại 1 ảnh đẹp nhất mỗi nhóm (Ctrl+A)"
        : "Tự động chọn các ảnh trùng và giữ lại 1 ảnh đẹp nhất mỗi nhóm (⌘A)",
      btnDeselectAll: "Bỏ chọn tất cả",
      sortBySize: "Sắp xếp theo dung lượng",
      sortByCount: "Sắp xếp theo số lượng ảnh",
      sortByNewest: "Sắp xếp: Mới nhất",
      sortByOldest: "Sắp xếp: Cũ nhất",
      emptyGroups: "Không có nhóm ảnh nào trong danh mục này.",
      emptyFlatItems: "Không có mục nào trong danh mục này.",
      loadingMoreGroups: "Đang tải thêm nhóm ảnh...",
      btnLoadMoreGroups: (loaded: number, total: number) =>
        `Tải thêm (${loaded}/${total})`,
      disconnectedVolumesNotice: (volumes: string) =>
        `Ổ đĩa ngoài đang ngắt kết nối (${volumes}) — Đã tạm ẩn và bảo toàn dữ liệu quét cho đến khi cắm lại.`,
      badgeKeepShort: "Giữ",
      badgeKeepTooltip: "Bản đề xuất giữ lại",
      bestPhotoBadge: "Đề xuất giữ",
      recommendedKeepBadge: "Đề xuất giữ",
      btnShowSidebar: "Hiện thanh bên",
      btnHideSidebar: "Ẩn thanh bên",
      viewSingle: "Xem lớn",
      viewGrid: "So sánh",
      viewGridFlat: "Lưới",
      btnPlayVideo: "Mở video",
      videoUnsupportedInline:
        "Định dạng video chưa hỗ trợ phát trực tiếp trong ứng dụng",
      videoOpenExternal: "Mở bằng trình phát mặc định",
      btnOpenPreview: "Preview",
      btnOpenFinder: isWindows ? "Explorer" : "Finder",
      btnOpenGroup: "Mở nhóm",
      btnFindSimilars: "Tìm ảnh tương tự",
      btnScoreAesthetics: "Chấm điểm thẩm mỹ",
      btnRescoreAesthetics: "Chấm lại thẩm mỹ",
      btnScoreAestheticsTooltip:
        "Phân tích khuôn mặt & mắt nhắm, góc nghiêng máy, bố cục và độ sắc nét cho các nhóm ảnh tương tự",
      aestheticBannerTitle:
        "Chấm điểm thẩm mỹ & chất lượng ảnh tương tự (Tùy chọn)",
      aestheticBannerDesc:
        "Đánh giá khuôn mặt & mắt nhắm, góc máy nghiêng, bố cục 1/3 và độ sắc nét để chọn bức ảnh đẹp nhất trong từng loạt chụp.",
      btnDismissBanner: "Ẩn gợi ý",
      btnShortcuts: "Phím tắt",
      btnShortcutsTooltip: "Xem danh sách phím tắt bàn phím",
      shortcutsTitle: "Phím tắt bàn phím",
      shortcutSearchFocus: "Tìm kiếm nhanh tên ảnh / thư mục",
      shortcutPrevNextPhoto: "Ảnh trước / tiếp theo trong nhóm",
      shortcutPrevNextGroup: "Nhóm ảnh trước / tiếp theo",
      shortcutToggleSelect: "Chọn / bỏ chọn ảnh đang xem",
      shortcutSwitchView: "Chuyển Xem lớn / So sánh",
      shortcutOpenPreview: isWindows
        ? "Mở ảnh bằng trình xem mặc định"
        : "Mở ảnh trong macOS Preview",
      shortcutRevealFinder: isWindows
        ? "Hiển thị ảnh trong Explorer"
        : "Hiển thị ảnh trong Finder",
      shortcutAutoSelect: "Chọn tự động trong mục hiện tại",
      shortcutEscape: "Đóng bảng phím tắt / Xóa tìm kiếm",
      searchPlaceholder: "Tìm kiếm",
      btnClearSearch: "Xóa tìm kiếm",
      emptySelectionTitle: "Chưa chọn nhóm ảnh nào",
      emptySelectionPrompt: isWindows
        ? "Chọn một nhóm ảnh từ danh sách bên trái để xem chi tiết, hoặc nhấn Ctrl+F để tìm kiếm nhanh."
        : "Chọn một nhóm ảnh từ danh sách bên trái để xem chi tiết, hoặc nhấn ⌘F để tìm kiếm nhanh.",
      statSelectedLine1: "ảnh chọn",
      statSelectedLine2: "vào Thùng rác",
      statTotalLine1: "ảnh trong",
      statTotalLine2: "nhóm này",
      statTotalItemsLine1: "mục trong",
      statTotalItemsLine2: "danh mục này",
      scoreLabel: "Chất lượng",
      techScoreShortLabel: "Kỹ thuật",
      aestheticScoreLabel: "Điểm thẩm mỹ",
      metricSharpness: "Độ nét",
      metricExposure: "Ánh sáng",
      metricContrast: "Tương phản",
      metricComposition: "Bố cục & Góc máy",
      metricFace: "Góc mặt & Mắt",
      tiltDeg: (deg: string) => `Lệch ${deg}°`,
      reasonHighestRes: "Độ phân giải cao nhất",
      reasonSharpest: "Sắc nét nhất",
      reasonBestExposure: "Ánh sáng tốt nhất",
      reasonBestContrast: "Tương phản tốt nhất",
      reasonLeastCompressed: "Ít nén nhất",
      reasonBestOverall: "Chất lượng tổng thể tốt nhất",
      reasonLargestFile: "Dung lượng lớn nhất",
      reasonEyesOpen: "Mắt mở rõ, không chớp",
      reasonFaceSharp: "Khuôn mặt rõ nét hơn",
      reasonLevelCamera: "Góc máy cân bằng, không nghiêng",
      reasonBetterComposition: "Bố cục hài hòa hơn",
      reasonBestAesthetics: "Thẩm mỹ tổng thể đẹp nhất",
      aestheticTags: {
        eyes_closed: "Nhắm mắt",
        face_blurry: "Mặt bị mờ",
        tilted_horizon: "Nghiêng góc máy",
        edge_subject: "Chủ thể sát mép",
        eyes_open_sharp: "Mắt mở sắc nét",
        level_horizon: "Góc máy thẳng",
        rule_of_thirds: "Bố cục 1/3",
      } satisfies Record<CanonicalAestheticTag, string>,
      statusSelectedToDelete: "Đã chọn chuyển vào Thùng rác",
      statusKeepingClickToDelete: "Đang giữ lại (Nhấn để chọn dọn)",
      statusSelectedForBin: "Đã chọn chuyển vào Thùng chờ",
      statusSelectedToRestore: "Đã chọn khôi phục",
      statusInBinClickToSelect: "Trong Thùng chờ (Nhấn để chọn)",
      filmstripSuggestedKeep: "• Đề xuất giữ",
      cardSuggestedKeep: "Đề xuất giữ lại",
      cardPhotoIndex: (idx: number) => `Ảnh #${idx}`,
      cardFolderPrefix: "Thư mục:",
      footerFoundPrefix: "Tổng cộng",
      footerInMiddle: "trong",
      footerPhotosSuffix: (count: number) => (count >= 0 ? "ảnh" : "ảnh"),
      btnShowInFinder: isWindows ? "Hiện trong Explorer" : "Hiện trong Finder",
      btnCleaning: "Đang chuyển vào Thùng rác...",
      btnFreeUp: (size: string) => `Chuyển vào Thùng rác (${size})`,
      btnFreeUpTooltip: isWindows
        ? "Chuyển an toàn các ảnh đã chọn vào Thùng rác (có thể khôi phục bất cứ lúc nào)"
        : "Chuyển an toàn các ảnh đã chọn vào Thùng rác macOS (có thể khôi phục bất cứ lúc nào)",
      btnMoveToBin: (size: string) => `Chuyển vào Thùng chờ (${size})`,
      btnMoveToBinTooltip:
        "Chuyển tạm các ảnh đã chọn vào Thùng chờ trong ứng dụng để xem lại trước khi chuyển vào Thùng rác",
    },
    overview: {
      title: "Tổng quan thư viện",
      btnScanOther: "Quét thư mục khác",
      btnRefresh: "Làm mới",
      btnBin: "Thùng chờ",
      heroReclaimable: "Có thể dọn",
      heroLibrary: "Thư viện",
      heroTotalFreed: "Đã dọn tổng cộng",
      btnFindSimilar: "Tìm ảnh tương tự",
      unitGroups: "nhóm",
      unitItems: "mục",
      countGroups: (count: number) => `${count} nhóm`,
      countItems: (count: number) => `${count} mục`,
      catDuplicatesTitle: "Ảnh trùng",
      catDuplicatesDesc: "Bản sao giống hệt 100%, giữ lại bản lớn nhất",
      catSimilarsTitle: "Ảnh tương tự",
      catSimilarsDesc: "Loạt chụp liên tiếp hoặc góc chụp gần giống nhau",
      catBlurryTitle: "Ảnh mờ",
      catBlurryDesc: "Ảnh rung tay hoặc mất nét được phát hiện tự động",
      catScreenshotsTitle: "Ảnh chụp màn hình",
      catScreenshotsDesc: "Ảnh chụp màn hình thiết bị và cửa sổ ứng dụng",
      catLargeTitle: "Video & file nặng",
      catLargeDesc: "Video và ảnh dung lượng lớn chiếm nhiều ổ đĩa",
      catBinTitle: "Thùng chờ",
      catBinDesc: "Các mục đang chờ xác nhận trước khi xóa",
      historyTitle: "Lịch sử dọn dẹp",
      historyEmpty: "Chưa có lịch sử dọn dẹp.",
      historyEntry: (count: number, size: string) =>
        `Đã dọn ${count} mục • ${size}`,
      disconnectedVolumesNotice: (volumes: string) =>
        `Ổ đĩa ngoài đang ngắt kết nối (${volumes}) — Đã tạm ẩn và bảo toàn dữ liệu quét cho đến khi cắm lại.`,
      emptyCategoryHint: "Không có mục nào",
      btnOpen: "Mở",
    },
    category: {
      backOverview: "Tổng quan",
      titleBlurry: "Ảnh mờ",
      titleScreenshots: "Ảnh chụp màn hình",
      titleLarge: "Video & file nặng",
      titleAll: "Tất cả",
      sortSize: "Dung lượng",
      sortNewest: "Mới nhất",
      sortOldest: "Cũ nhất",
      btnSelectAll: "Chọn tất cả",
      btnDeselectAll: "Bỏ chọn",
      blurryProtectionNote:
        "Ảnh mờ không bao giờ được tự động chọn sẵn để tránh mất nhầm ảnh kỷ niệm.",
      selectedSummary: (count: number, size: string) =>
        `Đã chọn ${count} mục (${size})`,
      btnMoveToBin: "Chuyển vào Thùng chờ",
      btnMoveToBinWithSize: (size: string) => `Chuyển vào Thùng chờ (${size})`,
      emptyTitle: "Không có mục nào trong danh mục này",
      emptyDesc: "Mọi thứ đều gọn gàng — chưa có mục nào cần xem xét.",
      loadingMore: "Đang tải thêm...",
      btnLoadMore: (loaded: number, total: number) =>
        `Tải thêm (${loaded}/${total})`,
      previewBtn: "Preview",
      revealBtn: isWindows ? "Explorer" : "Finder",
      previewClose: "Đóng",
      previewSelect: "Chọn",
      previewSelected: "Đã chọn",
      previewPrev: "Trước",
      previewNext: "Tiếp",
      previewVideoBadge: "Video",
      previewBlurScore: (score: string) => `Độ nét: ${score}`,
      previewFolder: "Thư mục",
      previewResolution: "Kích thước",
      previewSize: "Dung lượng",
    },
    bin: {
      backOverview: "Tổng quan",
      title: "Thùng chờ",
      bannerTitle: "Chưa xóa khỏi ổ đĩa",
      bannerDesc: isWindows
        ? "Các mục trong Thùng chờ vẫn còn nguyên vẹn trên ổ đĩa. Chỉ khi bạn nhấn Dọn sạch Thùng chờ, chúng mới được chuyển vào Recycle Bin (vẫn có thể khôi phục bất cứ lúc nào)."
        : "Các mục trong Thùng chờ vẫn còn nguyên vẹn trên ổ đĩa. Chỉ khi bạn nhấn Dọn sạch Thùng chờ, chúng mới được chuyển vào Thùng rác macOS (vẫn có thể khôi phục bất cứ lúc nào).",
      btnRestore: "Khôi phục",
      btnRestoreSelected: "Khôi phục đã chọn",
      btnRestoreAll: "Khôi phục tất cả",
      btnEmptyBin: (size: string) => `Dọn sạch Thùng chờ (${size})`,
      btnEmptying: "Đang dọn Thùng chờ...",
      confirmEmptyTitle: isWindows
        ? "Chuyển các mục trong Thùng chờ vào Recycle Bin?"
        : "Chuyển các mục trong Thùng chờ vào Thùng rác?",
      confirmEmptyDesc: (count: number, size: string) =>
        isWindows
          ? `Chuyển ${count} mục (${size}) từ Thùng chờ vào Recycle Bin? Bạn vẫn có thể khôi phục lại từ Recycle Bin bất cứ lúc nào.`
          : `Chuyển ${count} mục (${size}) từ Thùng chờ vào Thùng rác macOS? Bạn vẫn có thể khôi phục lại từ Thùng rác bất cứ lúc nào.`,
      confirmEmptyBtn: isWindows
        ? "Chuyển vào Recycle Bin"
        : "Chuyển vào Thùng rác",
      emptyTitle: "Thùng chờ đang trống",
      emptyDesc:
        "Các ảnh hoặc video bạn chọn bỏ sẽ tạm nằm ở đây để xem lại trước khi chuyển vào Thùng rác.",
      reportTitle: "Kết quả dọn dẹp",
      reportSubtitle: (deleted: number, failed: number) =>
        failed > 0
          ? `Đã chuyển ${deleted} mục vào ${isWindows ? "Recycle Bin" : "Thùng rác"} • ${failed} mục thất bại`
          : `Đã chuyển an toàn ${deleted} mục vào ${isWindows ? "Recycle Bin" : "Thùng rác"}`,
      reportFreedLabel: "Dung lượng giải phóng",
      reportDeletedLabel: "Thành công",
      reportFailedLabel: "Thất bại",
      reportErrDisconnected: "Ổ đĩa ngoài đang ngắt kết nối",
      reportErrFailed: isWindows
        ? "Không thể chuyển vào Recycle Bin"
        : "Không thể chuyển vào Thùng rác",
      reportClose: "Đóng",
    },
    update: {
      badgeAvailable: (version: string) =>
        `Có bản v${stripLeadingV(version)}`,
      sidebarUpdateSub: "Nhấn để xem & tải bản mới",
      btnCheckUpdate: "Kiểm tra cập nhật",
      checkingUpdate: "Đang kiểm tra...",
      modalTitle: (version: string) =>
        `Đã có UniPhoto v${stripLeadingV(version)}`,
      versionTransition: (current: string, latest: string) =>
        `v${stripLeadingV(current)} → v${stripLeadingV(latest)}`,
      releaseNotesLabel: "Điểm mới trong phiên bản này",
      defaultNotes:
        "Bản cập nhật mới cải thiện hiệu năng xử lý ảnh, độ ổn định và trải nghiệm sử dụng.",
      macGatekeeperHint:
        "Nếu macOS hỏi xác minh lần đầu mở bản mới, chạy trong Terminal:",
      btnViewReleasePage: "Xem trên GitHub",
      btnLater: "Để sau",
      btnDownload: "Tải bản cập nhật",
      btnInstallNow: "Cập nhật ngay",
      btnRetry: "Thử lại",
      btnClose: "Đóng",
      btnManualDownload: "Tải thủ công",
      autoInstallHint: isWindows
        ? "UniPhoto sẽ tự tải và mở bộ cài đặt, rồi đóng để hoàn tất. Lịch sử quét và cài đặt được giữ nguyên."
        : "UniPhoto sẽ tự tải, cài đặt và mở lại. Lịch sử quét và cài đặt được giữ nguyên.",
      downloadingLabel: "Đang tải bản cập nhật…",
      installingLabel: "Đang cài đặt…",
      restartingLabel: "Đã cài xong. UniPhoto đang khởi động lại…",
      installerLaunchedLabel: "Đã mở bộ cài đặt. UniPhoto sẽ đóng để bộ cài hoàn tất.",
      openedManuallyLabel:
        "Không thể tự thay ứng dụng ở vị trí hiện tại. Đã mở bộ cài — hãy kéo UniPhoto vào thư mục Applications.",
      installFailed: "Không thể tự cập nhật. Bạn có thể thử lại hoặc tải thủ công.",
      toastUpToDate: (version: string) =>
        `Bạn đang dùng phiên bản mới nhất (v${stripLeadingV(version)})`,
      toastCheckOffline:
        "Không có kết nối mạng. Vui lòng kiểm tra Internet rồi thử lại.",
      toastCheckRateLimited: (minutes: number | null) =>
        minutes
          ? `GitHub đang tạm giới hạn lượt kiểm tra từ mạng của bạn. Thử lại sau khoảng ${minutes} phút.`
          : "GitHub đang tạm giới hạn lượt kiểm tra từ mạng của bạn. Vui lòng thử lại sau.",
      toastCheckUnavailable:
        "Máy chủ cập nhật tạm thời không phản hồi. Vui lòng thử lại sau.",
    },
    tutorial: {
      btnOpenTutorial: "Hướng dẫn",
      btnOpenTutorialTooltip: "Xem hướng dẫn sử dụng nhanh",
      badgeStep: (current: number, total: number) =>
        `Bước ${current} / ${total}`,
      btnSkip: "Bỏ qua",
      btnPrev: "Quay lại",
      btnNext: "Tiếp theo",
      btnFinish: "Bắt đầu ngay",
      stepDotAria: (step: number) => `Chuyển đến bước ${step}`,
      previewOfflineBadge: "100% Ngoại tuyến",
      previewFolderSample: isWindows
        ? "D:\\Photos\\DuLich_2026"
        : "/Volumes/SSD/Photos_2026",
      previewBurstBadge: "Loạt chụp AI",
      previewSafeTrashBadge: isWindows
        ? "Khôi phục từ Recycle Bin bất cứ lúc nào"
        : "Khôi phục từ Thùng rác macOS bất cứ lúc nào",
      previewTrashTarget: isWindows ? "Recycle Bin" : "Thùng rác",
      step1Title: "Chọn hoặc kéo-thả thư mục ảnh",
      step1Desc: isWindows
        ? "Chọn bất kỳ thư mục ảnh nào trên máy tính hoặc ổ cứng rời để UniPhoto tự động kiểm tra."
        : "Chọn bất kỳ thư mục ảnh nào trên máy Mac hoặc ổ cứng rời để UniPhoto tự động kiểm tra.",
      step1Point1: isWindows
        ? "Nhấn duyệt trong Explorer hoặc kéo-thả trực tiếp thư mục vào cửa sổ ứng dụng."
        : "Nhấn duyệt trong Finder hoặc kéo-thả trực tiếp thư mục vào cửa sổ ứng dụng.",
      step1Point2:
        "Hỗ trợ định dạng .jpg, .jpeg, .png, .heic cùng các ổ đĩa gắn ngoài.",
      step1Point3: isWindows
        ? "Xử lý ngoại tuyến 100% — ảnh của bạn không bao giờ rời khỏi máy tính."
        : "Xử lý ngoại tuyến 100% — ảnh của bạn không bao giờ rời khỏi máy Mac.",
      step2Title: "Tổng quan thông minh & Mọi danh mục",
      step2Desc:
        "Tự động phân loại từ Ảnh trùng, Ảnh tương tự đến Ảnh mờ, Ảnh chụp màn hình và Video & file nặng.",
      step2Point1:
        "Ảnh trùng & Ảnh tương tự: tìm bản sao giống hệt 100% và gom loạt chụp liên tiếp để giữ lại ảnh đẹp nhất.",
      step2Point2:
        "Ảnh mờ, Ảnh chụp màn hình & Video & file nặng: lọc riêng thành từng mục trực quan để rà soát nhanh.",
      step2Point3:
        "Chuyển linh hoạt giữa phím 1 (Xem lớn) và phím 2 (So sánh) để rà soát nhanh.",
      step3Title: "Chấm điểm thẩm mỹ AI theo yêu cầu",
      step3Desc:
        "Trong mục Ảnh tương tự, bạn có thể chạy phân tích chuyên sâu bất cứ khi nào cần chọn ảnh đẹp nhất.",
      step3Point1:
        "Nhấn Chấm điểm thẩm mỹ ngay trong thanh công cụ Ảnh tương tự khi cần xếp hạng.",
      step3Point2:
        "Phát hiện mắt nhắm, khuôn mặt mờ, đường chân trời nghiêng và bố cục 1/3.",
      step3Point3:
        "Tự động đề xuất Giữ cho khung hình sắc nét, mắt mở rõ và cân đối nhất mỗi nhóm.",
      step4Title: "Thùng chờ & Dọn dẹp an toàn",
      step4Desc:
        "Xem lại mọi mục trong Thùng chờ trước khi chuyển vào Thùng rác — không lo mất nhầm ảnh kỷ niệm.",
      step4Point1: isWindows
        ? "Dùng Chọn tự động (Ctrl+A) hoặc phím Space để chọn ảnh cần bỏ cực nhanh."
        : "Dùng Chọn tự động (⌘A) hoặc phím Space để chọn ảnh cần bỏ cực nhanh.",
      step4Point2:
        "Mọi mục đã chọn được gom an toàn vào Thùng chờ (Bin) — có thể khôi phục lại bất cứ lúc nào.",
      step4Point3: isWindows
        ? "Dọn sạch Thùng chờ để chuyển an toàn vào Recycle Bin kèm báo cáo chi tiết từng tệp."
        : "Dọn sạch Thùng chờ để chuyển an toàn vào Thùng rác macOS kèm báo cáo chi tiết từng tệp.",
    },
  };
}

export type Translations = ReturnType<typeof createViTranslations>;

function createEnTranslations(isWindows: boolean): Translations {
  return {
    app: {
      windowTitle: "UniPhoto — Duplicate & Similar Photo Cleaner",
      dialogPickFolderTitle: "Select photo folder to scan",
      switchLangTooltip: "Chuyển sang Tiếng Việt",
      bootingBadge: "Starting Engine",
      bootTimeoutBadge: "Connection Timeout",
      bootingTitle: "Starting UniPhoto Photo Engine...",
      bootingSubtitle: isWindows
        ? "Loading local offline photo analysis services on your PC, this will only take a moment."
        : "Loading local offline photo analysis services on your Mac, this will only take a moment.",
      bootTimeoutDesc:
        "Could not connect to the local photo engine in time. Please try reconnecting.",
      btnRetryConnect: "Retry Connection",
      phaseResetting: "Clearing previous scan data...",
      phaseScanningDups:
        "Scanning folder and finding exact duplicate photos...",
      phaseClusteringAi:
        "Analyzing and grouping visually similar photos with AI...",
      phaseScoringAesthetics:
        "Scoring similar photos (face & closed eyes, camera tilt, composition & sharpness)...",
      groupFallback: (index: number) => `Group #${index}`,
      errScan: "An error occurred while scanning the folder",
      errCluster: "Failed to find similar photos",
      errAesthetic: "Failed to run aesthetic scoring",
      alertNoSelection: isWindows
        ? "Please select at least one photo to move to Recycle Bin."
        : "Please select at least one photo to move to Trash.",
      confirmCleanupTitle: isWindows
        ? "Move selected photos to Recycle Bin?"
        : "Move selected photos to Trash?",
      confirmCleanup: (count: number, size: string) =>
        isWindows
          ? `Move ${count} selected ${
              count === 1 ? "photo" : "photos"
            } (${size}) to Recycle Bin? You can restore ${
              count === 1 ? "it" : "them"
            } from Recycle Bin anytime.`
          : `Move ${count} selected ${
              count === 1 ? "photo" : "photos"
            } (${size}) to macOS Trash? You can restore ${
              count === 1 ? "it" : "them"
            } from Trash anytime.`,
      btnConfirmMoveTrash: isWindows ? "Move to Recycle Bin" : "Move to Trash",
      btnCancel: "Cancel",
      toastTrashedSuccess: (count: number, size: string) =>
        `Moved ${count} ${count === 1 ? "photo" : "photos"} to ${
          isWindows ? "Recycle Bin" : "Trash"
        } • Freed ${size}`,
      toastAestheticSuccess: (count: number) =>
        `Scored aesthetics for ${count} similar ${
          count === 1 ? "photo" : "photos"
        }`,
      toastCancelled: "Task stopped as requested • Saved processed results",
      toastDismiss: "Dismiss notification",
      errCleanup: isWindows
        ? "Failed to move selected photos to Recycle Bin"
        : "Failed to move selected photos to Trash",
      toastBinnedSuccess: (count: number, size: string) =>
        `Moved ${count} ${count === 1 ? "item" : "items"} to Bin • ${size}`,
      toastRestoredSuccess: (count: number) =>
        `Restored ${count} ${count === 1 ? "item" : "items"} from Bin`,
      toastBinEmptiedSuccess: (count: number, size: string) =>
        `Moved ${count} ${count === 1 ? "item" : "items"} to ${
          isWindows ? "Recycle Bin" : "Trash"
        } • Freed ${size}`,
      errBinEmpty: "Failed to empty Bin",
    },
    api: {
      errProgress: "Unable to read scan progress",
      errScan: "Error scanning folder",
      errCluster: "Error clustering photos with AI",
      errAesthetic: "Error scoring photo aesthetics",
      errCancelScan: "Unable to stop current task",
      errLoadClusters: "Unable to load AI photo clusters",
      errLoadDuplicates: "Unable to load duplicate groups",
      errRescore: "Unable to re-score photo quality",
      errDeletePhoto: isWindows
        ? "Error moving photo to Recycle Bin"
        : "Error moving photo to Trash",
      errDeleteMultiple: isWindows
        ? "Error moving selected photos to Recycle Bin"
        : "Error moving selected photos to Trash",
      errResetDb: "Unable to reset database",
      errSummary: "Unable to load library summary",
      errCategory: "Unable to load category items",
      errBinLoad: "Unable to load Bin",
      errBinAdd: "Unable to move selected items to Bin",
      errBinRestore: "Unable to restore items from Bin",
      errBinEmpty: "Unable to empty Bin",
    },
    home: {
      viewPreviousResults: (size: string) => `Previous scan (${size})`,
      heroTitle: "Find & Clean Duplicate Photos",
      heroSubtitle: isWindows
        ? "Select a photo folder on your PC to automatically detect exact duplicates and similar-angle shots, freeing up disk space safely."
        : "Select a photo folder on your Mac to automatically detect exact duplicates and similar-angle shots, freeing up disk space safely.",
      pickFolderTitle: "Select Photo Folder",
      pickFolderHint: isWindows
        ? "Click to browse in Explorer or drag & drop a folder here"
        : "Click to browse in Finder or drag & drop a folder here",
      dropFolderActive: "Drop photo folder here",
      selectedFolderLabel: "Selected Folder",
      changeFolderLink: "Choose another folder",
      optFindSimilar: "Also find visually similar photos",
      optClearOld: "Clear previous results before scanning",
      btnStartScan: "Start Scan",
      btnPickAndScan: "Select Folder & Scan",
      privacyFooter: isWindows
        ? "All photos are processed locally and privately on your PC"
        : "All photos are processed locally and privately on your Mac",
    },
    scanning: {
      badgeClustering: "AI Grouping",
      badgeScanning: "Scanning",
      badgeAesthetics: "Aesthetics",
      badgeCancelled: "Stopping",
      photoProgress: (current: number, total: number) =>
        `${current} / ${total} photos`,
      checkingFolder: "Checking folder...",
      checkingFile: (file: string) => `Processing: ${file}`,
      folderPrefix: (folder: string) => `Folder: ${folder}`,
      keptPhotos: "Kept:",
      duplicatePhotos: "Duplicates:",
      btnCancelScan: "Stop Task",
      btnCancelling: "Stopping...",
    },
    results: {
      btnChangeFolder: "Change Folder",
      btnRefresh: "Refresh",
      navOverview: "Overview",
      navBlurry: "Blurry",
      navScreenshots: "Screenshots",
      navLarge: "Videos & Large Files",
      navBin: "Bin",
      secStorage: "Storage",
      secDuplicates: "Exact Duplicates",
      navAllDuplicates: "Duplicates",
      secSimilars: "Similar Photos",
      navAllSimilars: "Similar Photos",
      navSelected: "Selected",
      selectedLabel: "Selected",
      selectedCount: (count: number) =>
        `${count} ${count === 1 ? "photo" : "photos"}`,
      masterSubtitle: (groups: number, size: string) =>
        `${groups} ${groups === 1 ? "group" : "groups"} • ${size}`,
      masterItemsSubtitle: (count: number, size: string) =>
        `${count} ${count === 1 ? "item" : "items"} • ${size}`,
      groupPhotosCount: (count: number) =>
        `${count} ${count === 1 ? "photo" : "photos"}`,
      groupSelectedCount: (checked: number, total: number) =>
        `Selected ${checked}/${total}`,
      btnAutoSelect: "Auto Select",
      btnAutoSelectTooltip: isWindows
        ? "Automatically select duplicates while keeping the best photo in each group (Ctrl+A)"
        : "Automatically select duplicates while keeping the best photo in each group (⌘A)",
      btnDeselectAll: "Deselect All",
      sortBySize: "Sort by Size",
      sortByCount: "Sort by Photo Count",
      sortByNewest: "Sort: Newest",
      sortByOldest: "Sort: Oldest",
      emptyGroups: "No photo groups in this category.",
      emptyFlatItems: "No items in this category.",
      loadingMoreGroups: "Loading more photo groups...",
      btnLoadMoreGroups: (loaded: number, total: number) =>
        `Load more (${loaded}/${total})`,
      disconnectedVolumesNotice: (volumes: string) =>
        `External drive disconnected (${volumes}) — Scan data for this drive is safely preserved until reconnected.`,
      badgeKeepShort: "Keep",
      badgeKeepTooltip: "Recommended to keep",
      bestPhotoBadge: "Best Shot",
      recommendedKeepBadge: "Recommended Keep",
      btnShowSidebar: "Show Sidebar",
      btnHideSidebar: "Hide Sidebar",
      viewSingle: "Large View",
      viewGrid: "Compare",
      viewGridFlat: "Grid",
      btnPlayVideo: "Play Video",
      videoUnsupportedInline: "This video format cannot be played inline",
      videoOpenExternal: "Open in Default Player",
      btnOpenPreview: "Preview",
      btnOpenFinder: isWindows ? "Explorer" : "Finder",
      btnOpenGroup: "Open Group",
      btnFindSimilars: "Find Similar",
      btnScoreAesthetics: "Score Aesthetics",
      btnRescoreAesthetics: "Re-score Aesthetics",
      btnScoreAestheticsTooltip:
        "Analyze face & closed eyes, camera tilt, composition, and sharpness across similar photo groups",
      aestheticBannerTitle:
        "AI Aesthetic & Quality Scoring for Similar Photos (Optional)",
      aestheticBannerDesc:
        "Evaluate face & closed eyes, camera tilt, composition, and sharpness/quality to pick the best shot in each similar group.",
      btnDismissBanner: "Dismiss",
      btnShortcuts: "Shortcuts",
      btnShortcutsTooltip: "View keyboard shortcuts",
      shortcutsTitle: "Keyboard Shortcuts",
      shortcutSearchFocus: "Focus search bar",
      shortcutPrevNextPhoto: "Previous / next photo in group",
      shortcutPrevNextGroup: "Previous / next group",
      shortcutToggleSelect: "Select / deselect current photo",
      shortcutSwitchView: "Switch Large View / Compare",
      shortcutOpenPreview: isWindows
        ? "Open in default photo viewer"
        : "Open in macOS Preview",
      shortcutRevealFinder: isWindows
        ? "Reveal photo in Explorer"
        : "Reveal photo in Finder",
      shortcutAutoSelect: "Auto-select in current tab",
      shortcutEscape: "Close popover / Clear search",
      searchPlaceholder: "Search",
      btnClearSearch: "Clear search",
      emptySelectionTitle: "No Photo Group Selected",
      emptySelectionPrompt: isWindows
        ? "Select a photo group from the list on the left to inspect, or press Ctrl+F to search."
        : "Select a photo group from the list on the left to inspect, or press ⌘F to search.",
      statSelectedLine1: "selected",
      statSelectedLine2: isWindows ? "for Recycle Bin" : "for Trash",
      statTotalLine1: "photos in",
      statTotalLine2: "this group",
      statTotalItemsLine1: "items in",
      statTotalItemsLine2: "this view",
      scoreLabel: "Quality",
      techScoreShortLabel: "Tech",
      aestheticScoreLabel: "Aesthetic Score",
      metricSharpness: "Sharpness",
      metricExposure: "Exposure",
      metricContrast: "Contrast",
      metricComposition: "Composition",
      metricFace: "Face & Eyes",
      tiltDeg: (deg: string) => `Tilt ${deg}°`,
      reasonHighestRes: "Highest resolution",
      reasonSharpest: "Sharpest focus",
      reasonBestExposure: "Best exposure",
      reasonBestContrast: "Best contrast",
      reasonLeastCompressed: "Least compressed",
      reasonBestOverall: "Best overall quality",
      reasonLargestFile: "Largest file size",
      reasonEyesOpen: "Eyes open & sharp",
      reasonFaceSharp: "Sharper face",
      reasonLevelCamera: "Level camera horizon",
      reasonBetterComposition: "Better composition",
      reasonBestAesthetics: "Best overall aesthetics",
      aestheticTags: {
        eyes_closed: "Closed eyes",
        face_blurry: "Blurry face",
        tilted_horizon: "Tilted horizon",
        edge_subject: "Edge subject",
        eyes_open_sharp: "Sharp open eyes",
        level_horizon: "Level camera",
        rule_of_thirds: "Rule of thirds",
      } satisfies Record<CanonicalAestheticTag, string>,
      statusSelectedToDelete: isWindows
        ? "Selected to move to Recycle Bin"
        : "Selected to move to Trash",
      statusKeepingClickToDelete: isWindows
        ? "Keeping (Click to select for Recycle Bin)"
        : "Keeping (Click to select for Trash)",
      statusSelectedForBin: "Selected for Bin",
      statusSelectedToRestore: "Selected to restore",
      statusInBinClickToSelect: "In Bin (Click to select)",
      filmstripSuggestedKeep: "• Keep",
      cardSuggestedKeep: "Recommended to keep",
      cardPhotoIndex: (idx: number) => `Photo #${idx}`,
      cardFolderPrefix: "Folder:",
      footerFoundPrefix: "Total",
      footerInMiddle: "across",
      footerPhotosSuffix: (count: number) =>
        count === 1 ? "photo" : "photos",
      btnShowInFinder: isWindows ? "Reveal in Explorer" : "Reveal in Finder",
      btnCleaning: isWindows ? "Moving to Recycle Bin..." : "Moving to Trash...",
      btnFreeUp: (size: string) =>
        isWindows
          ? `Move to Recycle Bin (${size})`
          : `Move to Trash (${size})`,
      btnFreeUpTooltip: isWindows
        ? "Safely move selected photos to Recycle Bin (restorable anytime)"
        : "Safely move selected photos to macOS Trash (restorable anytime)",
      btnMoveToBin: (size: string) => `Move to Bin (${size})`,
      btnMoveToBinTooltip:
        "Stage selected photos in the in-app Bin to review before moving to system trash",
    },
    overview: {
      title: "Library Overview",
      btnScanOther: "Scan Folder",
      btnRefresh: "Refresh",
      btnBin: "Bin",
      heroReclaimable: "Reclaimable",
      heroLibrary: "Library",
      heroTotalFreed: "Total Freed",
      btnFindSimilar: "Find Similar",
      unitGroups: "groups",
      unitItems: "items",
      countGroups: (count: number) =>
        `${count} ${count === 1 ? "group" : "groups"}`,
      countItems: (count: number) =>
        `${count} ${count === 1 ? "item" : "items"}`,
      catDuplicatesTitle: "Duplicates",
      catDuplicatesDesc: "100% identical copies, keeping the largest file",
      catSimilarsTitle: "Similar",
      catSimilarsDesc: "Burst shots and visually similar angles",
      catBlurryTitle: "Blurry",
      catBlurryDesc: "Out-of-focus or motion-blurred photos detected locally",
      catScreenshotsTitle: "Screenshots",
      catScreenshotsDesc: "Captured screen images and app window snapshots",
      catLargeTitle: "Videos & Large Files",
      catLargeDesc: "Videos and oversized photos taking up disk space",
      catBinTitle: "Bin",
      catBinDesc: "Staged items waiting for final cleanup",
      historyTitle: "Cleanup History",
      historyEmpty: "No cleanup history yet.",
      historyEntry: (count: number, size: string) =>
        `Cleaned ${count} ${count === 1 ? "item" : "items"} • ${size}`,
      disconnectedVolumesNotice: (volumes: string) =>
        `External drive disconnected (${volumes}) — Scan data for this drive is safely preserved until reconnected.`,
      emptyCategoryHint: "Nothing to clean",
      btnOpen: "Open",
    },
    category: {
      backOverview: "Overview",
      titleBlurry: "Blurry",
      titleScreenshots: "Screenshots",
      titleLarge: "Videos & Large Files",
      titleAll: "All Media",
      sortSize: "Size",
      sortNewest: "Newest",
      sortOldest: "Oldest",
      btnSelectAll: "Select All",
      btnDeselectAll: "Deselect",
      blurryProtectionNote:
        "Blurry photos are never auto-selected to avoid accidentally losing cherished memories.",
      selectedSummary: (count: number, size: string) =>
        `Selected ${count} ${count === 1 ? "item" : "items"} (${size})`,
      btnMoveToBin: "Move to Bin",
      btnMoveToBinWithSize: (size: string) => `Move to Bin (${size})`,
      emptyTitle: "No items in this category",
      emptyDesc: "Everything looks clean — no items found to review.",
      loadingMore: "Loading more...",
      btnLoadMore: (loaded: number, total: number) =>
        `Load more (${loaded}/${total})`,
      previewBtn: "Preview",
      revealBtn: isWindows ? "Explorer" : "Finder",
      previewClose: "Close",
      previewSelect: "Select",
      previewSelected: "Selected",
      previewPrev: "Previous",
      previewNext: "Next",
      previewVideoBadge: "Video",
      previewBlurScore: (score: string) => `Sharpness: ${score}`,
      previewFolder: "Folder",
      previewResolution: "Dimensions",
      previewSize: "Size",
    },
    bin: {
      backOverview: "Overview",
      title: "Bin",
      bannerTitle: "Not deleted from disk yet",
      bannerDesc: isWindows
        ? "Items in the Bin are still untouched on your drive. Only when you click Empty Bin will they be moved to the Windows Recycle Bin (restorable anytime)."
        : "Items in the Bin are still untouched on your drive. Only when you click Empty Bin will they be moved to macOS Trash (restorable anytime).",
      btnRestore: "Restore",
      btnRestoreSelected: "Restore Selected",
      btnRestoreAll: "Restore All",
      btnEmptyBin: (size: string) => `Empty Bin (${size})`,
      btnEmptying: "Emptying Bin...",
      confirmEmptyTitle: isWindows
        ? "Move Bin items to Recycle Bin?"
        : "Move Bin items to macOS Trash?",
      confirmEmptyDesc: (count: number, size: string) =>
        isWindows
          ? `Move ${count} ${
              count === 1 ? "item" : "items"
            } (${size}) from Bin to Windows Recycle Bin? You can still restore them from Recycle Bin anytime.`
          : `Move ${count} ${
              count === 1 ? "item" : "items"
            } (${size}) from Bin to macOS Trash? You can still restore them from Trash anytime.`,
      confirmEmptyBtn: isWindows ? "Move to Recycle Bin" : "Move to Trash",
      emptyTitle: "Bin is Empty",
      emptyDesc:
        "Photos or videos you stage for removal will wait here for final review before moving to system trash.",
      reportTitle: "Cleanup Report",
      reportSubtitle: (deleted: number, failed: number) =>
        failed > 0
          ? `Moved ${deleted} ${deleted === 1 ? "item" : "items"} to ${
              isWindows ? "Recycle Bin" : "Trash"
            } • ${failed} failed`
          : `Safely moved ${deleted} ${deleted === 1 ? "item" : "items"} to ${
              isWindows ? "Recycle Bin" : "Trash"
            }`,
      reportFreedLabel: "Space Freed",
      reportDeletedLabel: "Moved",
      reportFailedLabel: "Failed",
      reportErrDisconnected: "External drive disconnected",
      reportErrFailed: isWindows
        ? "Could not move to Recycle Bin"
        : "Could not move to Trash",
      reportClose: "Done",
    },
    update: {
      badgeAvailable: (version: string) =>
        `Update v${stripLeadingV(version)}`,
      sidebarUpdateSub: "Click to view & download",
      btnCheckUpdate: "Check for Updates",
      checkingUpdate: "Checking...",
      modalTitle: (version: string) =>
        `UniPhoto v${stripLeadingV(version)} Available`,
      versionTransition: (current: string, latest: string) =>
        `v${stripLeadingV(current)} → v${stripLeadingV(latest)}`,
      releaseNotesLabel: "What’s New",
      defaultNotes:
        "This update includes performance improvements, stability fixes, and UI refinements.",
      macGatekeeperHint:
        "If macOS Gatekeeper prompts on first launch, run in Terminal:",
      btnViewReleasePage: "Release Page",
      btnLater: "Later",
      btnDownload: "Download Update",
      btnInstallNow: "Update Now",
      btnRetry: "Try Again",
      btnClose: "Close",
      btnManualDownload: "Download manually",
      autoInstallHint: isWindows
        ? "UniPhoto will download and open the installer, then close so it can finish. Your scan history and settings are kept."
        : "UniPhoto will download, install and relaunch itself. Your scan history and settings are kept.",
      downloadingLabel: "Downloading update…",
      installingLabel: "Installing…",
      restartingLabel: "Installed. UniPhoto is restarting…",
      installerLaunchedLabel: "The installer is open. UniPhoto will close so it can finish.",
      openedManuallyLabel:
        "UniPhoto can’t replace itself in its current location. The installer is open — drag UniPhoto into Applications.",
      installFailed: "The update couldn’t be installed automatically. Try again or download it manually.",
      toastUpToDate: (version: string) =>
        `You’re on the latest version (v${stripLeadingV(version)})`,
      toastCheckOffline:
        "You’re offline. Check your Internet connection and try again.",
      toastCheckRateLimited: (minutes: number | null) =>
        minutes
          ? `GitHub is temporarily limiting update checks from your network. Try again in about ${minutes} min.`
          : "GitHub is temporarily limiting update checks from your network. Please try again later.",
      toastCheckUnavailable:
        "The update server isn’t responding right now. Please try again later.",
    },
    tutorial: {
      btnOpenTutorial: "Guide",
      btnOpenTutorialTooltip: "Open quick user guide",
      badgeStep: (current: number, total: number) =>
        `Step ${current} of ${total}`,
      btnSkip: "Skip",
      btnPrev: "Previous",
      btnNext: "Next",
      btnFinish: "Get Started",
      stepDotAria: (step: number) => `Go to step ${step}`,
      previewOfflineBadge: "100% Offline",
      previewFolderSample: isWindows
        ? "D:\\Photos\\Vacation_2026"
        : "/Volumes/SSD/Photos_2026",
      previewBurstBadge: "AI Burst",
      previewSafeTrashBadge: isWindows
        ? "Restorable from Recycle Bin anytime"
        : "Restorable from macOS Trash anytime",
      previewTrashTarget: isWindows ? "Recycle Bin" : "Trash",
      step1Title: "Pick or Drag & Drop a Folder",
      step1Desc: isWindows
        ? "Choose any photo folder on your PC or external drive for UniPhoto to scan automatically."
        : "Choose any photo folder on your Mac or external drive for UniPhoto to scan automatically.",
      step1Point1: isWindows
        ? "Click to browse in Explorer or drag & drop a folder directly onto the app window."
        : "Click to browse in Finder or drag & drop a folder directly onto the app window.",
      step1Point2:
        "Supports .jpg, .jpeg, .png, and .heic formats as well as external drives.",
      step1Point3: isWindows
        ? "100% offline processing — your photos never leave your PC."
        : "100% offline processing — your photos never leave your Mac.",
      step2Title: "Smart Overview & Every Category",
      step2Desc:
        "Automatically organizes Duplicates, Similar shots, Blurry photos, Screenshots, and Videos & Large Files.",
      step2Point1:
        "Duplicates & Similar: groups 100% identical copies and burst sequences while keeping the best frame.",
      step2Point2:
        "Blurry, Screenshots & Videos & Large Files: sorted into dedicated views for rapid inspection.",
      step2Point3:
        "Switch effortlessly between 1 (Large View) and 2 (Compare) to triage in seconds.",
      step3Title: "On-Demand AI Aesthetic Scoring",
      step3Desc:
        "Inside Similar Photos, run deep AI scoring whenever you want help picking the best frame.",
      step3Point1:
        "Click Score Aesthetics inside Similar Photos whenever you need AI ranking.",
      step3Point2:
        "Detects closed eyes, blurry faces, tilted horizons, and rule-of-thirds composition.",
      step3Point3:
        "Automatically highlights the sharpest, best-composed frame in each group as Keep.",
      step4Title: "Bin & Safe Cleanup",
      step4Desc:
        "Review everything staged in your Bin before moving to system trash — zero risk of losing cherished memories.",
      step4Point1: isWindows
        ? "Use Auto Select (Ctrl+A) or Space to pick photos for removal effortlessly."
        : "Use Auto Select (⌘A) or Space to pick photos for removal effortlessly.",
      step4Point2:
        "Selected items are staged safely in the in-app Bin — restore anything with one click.",
      step4Point3: isWindows
        ? "Empty Bin to move items safely to Windows Recycle Bin with a clear per-file cleanup report."
        : "Empty Bin to move items safely to macOS Trash with a clear per-file cleanup report.",
    },
  };
}

export const macTranslations: Record<Language, Translations> = {
  vi: createViTranslations(false),
  en: createEnTranslations(false),
};

export const winTranslations: Record<Language, Translations> = {
  vi: createViTranslations(true),
  en: createEnTranslations(true),
};

export function getTranslations(
  lang: Language,
  isWindows = isWindowsPlatform()
): Translations {
  return isWindows ? winTranslations[lang] : macTranslations[lang];
}

export const translations: Record<Language, Translations> = isWindowsPlatform()
  ? winTranslations
  : macTranslations;

const BACKEND_STATUS_EN_MAP: Record<string, string> = {
  "Đang chuẩn bị...": "Preparing...",
  "Đang bắt đầu quét...": "Starting scan...",
  "Hoàn tất quét thư mục": "Folder scan complete",
  "Đang khởi tạo AI MobileNetV2...": "Initializing MobileNetV2 AI...",
  "Không có ảnh cần gom cụm": "No photos to cluster",
  "Hoàn tất": "Completed",
  "Hoàn tất gom cụm AI": "AI clustering complete",
  "Đang khởi tạo chấm điểm thẩm mỹ AI...":
    "Initializing AI aesthetic scoring...",
  "Không có cụm ảnh tương tự cần chấm thẩm mỹ":
    "No similar photo clusters to score",
  "Hoàn tất chấm điểm thẩm mỹ AI": "AI aesthetic scoring complete",
  "Đã dừng quét thư mục": "Folder scan stopped",
  "Đã dừng gom cụm AI": "AI clustering stopped",
  "Đã dừng chấm điểm thẩm mỹ AI": "AI aesthetic scoring stopped",
  "Đã gửi yêu cầu dừng tác vụ.": "Cancellation requested.",
};

export function localizeBackendFileStatus(
  statusOrFile: string,
  lang: Language
): string {
  if (!statusOrFile || lang === "vi") return statusOrFile;
  return BACKEND_STATUS_EN_MAP[statusOrFile] ?? statusOrFile;
}
