const SITE_CONFIG = {
  version: "v0.3.2",
  githubRepo: "hungtun/UniPhoto", // Đổi thành "<username>/<repo>" của bạn trên GitHub
  downloadUrlDmg: "https://github.com/hungtun/UniPhoto/releases/latest/download/UniPhoto_0.3.2_aarch64.dmg",
  downloadUrlZip: "https://github.com/hungtun/UniPhoto/releases/latest/download/UniPhoto_0.3.2_aarch64.zip",
  downloadUrlWinExe: "https://github.com/hungtun/UniPhoto/releases/latest/download/UniPhoto_0.3.2_x64-setup.exe",
  winSizeLabel: "~98 MB",
  githubUrl: "https://github.com/hungtun/UniPhoto",
  autoFetchLatestRelease: true,
};

(function () {
  "use strict";

  const LANG_STORAGE_KEY = "uniphoto_lang";
  const releaseState = {
    version: SITE_CONFIG.version,
    dmgUrl: SITE_CONFIG.downloadUrlDmg,
    zipUrl: SITE_CONFIG.downloadUrlZip,
    winUrl: SITE_CONFIG.downloadUrlWinExe,
    winSizeLabel: SITE_CONFIG.winSizeLabel,
    downloadCount: 0,
    githubUrl: SITE_CONFIG.githubUrl,
  };

  const I18N = {
    vi: {
      meta: {
        title: "UniPhoto — Dọn sạch ảnh trùng trên Mac & Windows",
        description: "Ứng dụng miễn phí cho macOS & Windows giúp lọc ảnh trùng, gom loạt chụp liên tiếp và chọn tấm sắc nét nhất. 100% Offline.",
      },
      nav: { download: "Tải về" },
      hero: {
        title: "Dọn sạch ảnh trùng trên Mac & Windows.",
        subtitle: "Lọc ảnh trùng, ảnh mờ, ảnh chụp màn hình và giữ lại tấm sắc nét nhất.",
        ctaDmg: "Tải cho macOS",
        ctaWin: "Tải cho Windows",
        zipLink: "macOS .zip",
        reqOs: "macOS 12+ & Windows 10/11",
        reqFree: "Miễn phí & 100% Offline",
        blockedLink: "Bị macOS chặn khi mở?",
        downloadsUnit: "lượt tải",
      },
      mockup: {
        secLibrary: "Danh mục",
        navDuplicates: "Ảnh trùng lặp",
        navSimilars: "Ảnh tương tự",
        navBlurry: "Ảnh mờ",
        navScreenshots: "Ảnh chụp màn hình",
        navLarge: "Video & file nặng",
        navSelected: "Đã chọn",
        navBin: "Thùng chờ",
        btnRestore: "Khôi phục",
        resetDemo: "Làm mới demo",
        secStorage: "Lưu trữ",
        statusReady: "UniPhoto • Sẵn sàng",
        searchPlaceholder: "Tìm kiếm",
        viewSingle: "Xem lớn",
        viewCompare: "So sánh",
        viewGrid: "Lưới",
        btnAiScored: "Điểm AI",
      },
      mockupDynamic: {
        recommendedKeepLargest: "✓ Giữ bản lớn nhất",
        keepShort: "Giữ",
        selectedForTrash: "Chọn bỏ",
        keepingClickToSelect: "Đang giữ",
        inBin: "Trong Thùng chờ",
        screenshotTag: "Ảnh chụp màn hình",
        largeTag: "File nặng",
        itemsUnit: "mục",
        techLabel: "Độ nét",
        compBarLabel: "Bố cục",
        faceBarLabel: "Khuôn mặt",
        groupsUnit: "nhóm",
        photosUnit: "ảnh",
        moveToBinPrefix: "Chuyển vào Thùng chờ",
        emptyBinPrefix: "Dọn sạch Thùng chờ",
        footerTotalPrefix: "Tổng",
        emptySelected: "Chưa chọn ảnh nào.",
        emptyBin: "Thùng chờ trống — mục bạn bỏ sẽ nằm đây để xem lại.",
        emptyTab: "Không còn mục nào ở đây.",
        toastBinned: (n, mb) => `Đã chuyển ${n} mục (${mb}) vào Thùng chờ.`,
        toastEmptied: (n, mb) => `Đã chuyển ${n} mục (${mb}) vào Thùng rác hệ thống.`,
        toastRestored: (n) => `Đã khôi phục ${n} mục.`,
        toastReset: "Đã làm mới dữ liệu demo.",
        toastNothing: "Chưa chọn mục nào.",
        toastAutoSelected: "Đã chọn ảnh thừa, giữ lại 1 tấm tốt nhất mỗi nhóm.",
        toastAutoSelectedFlat: "Đã chọn tất cả mục trong danh mục này.",
        toastAiInfo: "AI chấm mắt mở, độ nét và góc máy cho Ảnh tương tự.",
        tags: {
          eyes_open_sharp: "Mắt mở nét",
          level_horizon: "Góc thẳng",
          rule_of_thirds: "Bố cục 1/3",
          eyes_closed: "Nhắm mắt",
          tilted_horizon: "Nghiêng góc",
          edge_subject: "Sát mép",
          face_blurry: "Mặt mờ",
        },
      },
      features: {
        c1Title: "Giao diện Liquid Glass",
        c1Desc: "Kính lỏng mượt mà, phím tắt nhanh và kéo-thả thư mục.",
        c2Title: "Lọc trùng tức thì",
        c2Desc: "Tự động giữ lại file gốc có dung lượng lớn nhất.",
        c3Title: "AI chọn ảnh đẹp",
        c3Desc: "Phát hiện mắt nhắm, mặt mờ và góc máy bị nghiêng.",
        c4Title: "Ảnh mờ, chụp màn hình & video",
        c4Desc: "Tự phân loại riêng từng nhóm để dọn nhanh trong vài giây.",
        c5Title: "Tổng quan thư viện",
        c5Desc: "Vòng dung lượng có thể dọn, lịch sử dọn dẹp và mọi danh mục.",
        c6Title: "Thùng chờ an toàn & Offline",
        c6Desc: "Xem lại, khôi phục trước khi chuyển vào Thùng rác. Không tải ảnh lên mạng.",
      },
      install: {
        badge: "Khuyên dùng",
        title: "Cài nhanh trên macOS bằng một dòng lệnh",
        desc: "Mở Terminal, dán lệnh dưới đây. UniPhoto bản mới nhất sẽ được tải, cài vào Applications và mở ngay — macOS không chặn vì file không bị gắn cờ “tải từ Internet”.",
        dmgSummary: "Đã tải file .dmg và bị báo “Not Opened”?",
        dmgDesc: "macOS chặn vì UniPhoto chưa được Apple công chứng. Gỡ cờ cho file vừa tải rồi mở lại, kéo UniPhoto vào Applications:",
        appDesc: "Nếu app vẫn bị chặn ở lần mở đầu tiên:",
        settingsAlt: "Không dùng Terminal: bấm Done, vào System Settings → Privacy & Security, chọn “Open Anyway”.",
        winNote: "Windows: nếu SmartScreen báo “Windows protected your PC”, chọn More info → Run anyway.",
        btnCopy: "Sao chép",
        btnCopied: "Đã chép ✓",
      },
      footer: { note: "Miễn phí cho macOS & Windows" },
    },
    en: {
      meta: {
        title: "UniPhoto — Clean duplicate photos on Mac & Windows",
        description: "Free desktop app for macOS & Windows to find exact duplicates, group burst shots, and keep your sharpest frame. 100% Offline.",
      },
      nav: { download: "Download" },
      hero: {
        title: "Clean duplicate photos on Mac & Windows.",
        subtitle: "Find duplicates, blurry shots and screenshots, and keep your sharpest frame.",
        ctaDmg: "Download for macOS",
        ctaWin: "Download for Windows",
        zipLink: "macOS .zip",
        reqOs: "macOS 12+ & Windows 10/11",
        reqFree: "Free & 100% Offline",
        blockedLink: "Blocked by macOS?",
        downloadsUnit: "downloads",
      },
      mockup: {
        secLibrary: "Library",
        navDuplicates: "Duplicates",
        navSimilars: "Similar Photos",
        navBlurry: "Blurry",
        navScreenshots: "Screenshots",
        navLarge: "Videos & Large Files",
        navSelected: "Selected",
        navBin: "Bin",
        btnRestore: "Restore",
        resetDemo: "Reset demo",
        secStorage: "Storage",
        statusReady: "UniPhoto • Ready",
        searchPlaceholder: "Search",
        viewSingle: "Large View",
        viewCompare: "Compare",
        viewGrid: "Grid",
        btnAiScored: "AI Score",
      },
      mockupDynamic: {
        recommendedKeepLargest: "✓ Keep largest",
        keepShort: "Keep",
        selectedForTrash: "Marked for Bin",
        keepingClickToSelect: "Keeping",
        inBin: "In Bin",
        screenshotTag: "Screenshot",
        largeTag: "Large file",
        itemsUnit: "items",
        techLabel: "Sharpness",
        compBarLabel: "Framing",
        faceBarLabel: "Face",
        groupsUnit: "groups",
        photosUnit: "photos",
        moveToBinPrefix: "Move to Bin",
        emptyBinPrefix: "Empty Bin",
        footerTotalPrefix: "Total",
        emptySelected: "No photos selected.",
        emptyBin: "Bin is empty — items you remove wait here for review.",
        emptyTab: "Nothing left here.",
        toastBinned: (n, mb) => `Moved ${n} items (${mb}) to the Bin.`,
        toastEmptied: (n, mb) => `Moved ${n} items (${mb}) to the system Trash.`,
        toastRestored: (n) => `Restored ${n} items.`,
        toastReset: "Demo data reset.",
        toastNothing: "Nothing selected.",
        toastAutoSelected: "Selected extras, keeping the best shot per group.",
        toastAutoSelectedFlat: "Selected every item in this category.",
        toastAiInfo: "AI scores open eyes, sharpness, and horizon on Similar Photos.",
        tags: {
          eyes_open_sharp: "Sharp eyes",
          level_horizon: "Level horizon",
          rule_of_thirds: "Rule of thirds",
          eyes_closed: "Closed eyes",
          tilted_horizon: "Tilted",
          edge_subject: "Edge subject",
          face_blurry: "Blurry face",
        },
      },
      features: {
        c1Title: "Liquid Glass UI",
        c1Desc: "Fluid glass interface, keyboard shortcuts, and folder drag & drop.",
        c2Title: "Instant Duplicates",
        c2Desc: "Automatically keeps the largest original file.",
        c3Title: "Smart Burst AI",
        c3Desc: "Spots closed eyes, blurry faces, and tilted horizons.",
        c4Title: "Blurry, Screenshots & Videos",
        c4Desc: "Sorted into their own views so you can clear them in seconds.",
        c5Title: "Library Overview",
        c5Desc: "Reclaimable-space ring, cleanup history, and every category at a glance.",
        c6Title: "Safe Bin & 100% Offline",
        c6Desc: "Review and restore before anything hits the Trash. Nothing leaves your device.",
      },
      install: {
        badge: "Recommended",
        title: "Install on macOS with one command",
        desc: "Open Terminal and paste the command below. It downloads the latest UniPhoto, installs it into Applications and opens it — macOS won’t block it because the file isn’t flagged as downloaded from the Internet.",
        dmgSummary: "Downloaded the .dmg and got “Not Opened”?",
        dmgDesc: "macOS blocks it because UniPhoto isn’t notarized by Apple yet. Clear the flag on the downloaded file, open it again and drag UniPhoto into Applications:",
        appDesc: "If the app is still blocked on first launch:",
        settingsAlt: "Without Terminal: click Done, open System Settings → Privacy & Security and choose “Open Anyway”.",
        winNote: "Windows: if SmartScreen shows “Windows protected your PC”, choose More info → Run anyway.",
        btnCopy: "Copy",
        btnCopied: "Copied ✓",
      },
      footer: { note: "Free for macOS & Windows" },
    },
  };

  function renderSceneSvg(sceneKey) {
    switch (sceneKey) {
      case "bridge":
        return `<svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="bgBridge" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E1B4B"/><stop offset="52%" stop-color="#C2410C"/><stop offset="100%" stop-color="#FBBF24"/></linearGradient></defs><rect width="400" height="250" fill="url(#bgBridge)"/><circle cx="275" cy="92" r="34" fill="#FDE68A" opacity="0.92"/><path d="M0 175 Q95 130 205 162 T400 148 L400 250 L0 250 Z" fill="#312E81" opacity="0.72"/><path d="M0 198 Q130 165 260 190 T400 182 L400 250 L0 250 Z" fill="#1E1B4B"/><path d="M35 168 Q200 112 365 168" fill="none" stroke="#FCD34D" stroke-width="6" stroke-linecap="round"/><path d="M35 173 Q200 117 365 173" fill="none" stroke="#FEF3C7" stroke-width="1.6" opacity="0.8"/></svg>`;
      case "halong":
        return `<svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="skyHalong" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0F172A"/><stop offset="55%" stop-color="#0E7490"/><stop offset="100%" stop-color="#67E8F9"/></linearGradient><linearGradient id="seaHalong" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0D9488"/><stop offset="100%" stop-color="#064E3B"/></linearGradient></defs><rect width="400" height="150" fill="url(#skyHalong)"/><rect y="150" width="400" height="100" fill="url(#seaHalong)"/><path d="M45 150 L75 78 L112 96 L138 66 L172 150 Z" fill="#115E59"/><path d="M215 150 L248 84 L278 105 L306 74 L344 150 Z" fill="#134E4A"/><ellipse cx="195" cy="198" rx="34" ry="5" fill="#F97316"/><line x1="175" y1="191" x2="215" y2="205" stroke="#FDE68A" stroke-width="2.5"/></svg>`;
      case "hoian":
        return `<svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="250" fill="#131126"/><rect y="168" width="400" height="82" fill="#0B0A17"/><line x1="20" y1="45" x2="380" y2="62" stroke="#4B5563" stroke-width="1.5"/><circle cx="88" cy="72" r="16" fill="#EF4444"/><circle cx="158" cy="78" r="18" fill="#F59E0B"/><circle cx="235" cy="76" r="17" fill="#10B981"/><circle cx="312" cy="82" r="16" fill="#EC4899"/><ellipse cx="88" cy="196" rx="14" ry="4" fill="#EF4444" opacity="0.45"/><ellipse cx="158" cy="202" rx="18" ry="5" fill="#F59E0B" opacity="0.5"/><ellipse cx="235" cy="200" rx="16" ry="4" fill="#10B981" opacity="0.45"/><ellipse cx="312" cy="205" rx="14" ry="4" fill="#EC4899" opacity="0.45"/></svg>`;
      case "portrait_good":
      case "portrait_blink":
      case "portrait_tilt": {
        const isBlink = sceneKey === "portrait_blink";
        const isTilt = sceneKey === "portrait_tilt";
        const rot = isTilt ? 'transform="rotate(6.3 200 125)"' : "";
        const eyes = isBlink
          ? `<path d="M178 106 Q186 112 194 106" fill="none" stroke="#1E293B" stroke-width="2.6" stroke-linecap="round"/><path d="M206 106 Q214 112 222 106" fill="none" stroke="#1E293B" stroke-width="2.6" stroke-linecap="round"/>`
          : `<circle cx="186" cy="105" r="3.6" fill="#0F172A"/><circle cx="187.2" cy="103.8" r="1.1" fill="#FFF"/><circle cx="214" cy="105" r="3.6" fill="#0F172A"/><circle cx="215.2" cy="103.8" r="1.1" fill="#FFF"/>`;
        const guide = isTilt ? `<line x1="24" y1="158" x2="376" y2="158" stroke="#FBBF24" stroke-width="1.3" stroke-dasharray="5 5" opacity="0.75"/>` : "";
        return `<svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="bgP_${sceneKey}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E3A5F"/><stop offset="65%" stop-color="#3B82F6"/><stop offset="100%" stop-color="#93C5FD"/></linearGradient></defs><rect width="400" height="250" fill="#0F172A"/><g ${rot}><rect x="-30" y="-30" width="460" height="205" fill="url(#bgP_${sceneKey})"/><rect x="-30" y="158" width="460" height="130" fill="#14532D"/><path d="M-20 158 L70 112 L150 158 Z" fill="#1E293B" opacity="0.45"/><path d="M250 158 L335 104 L420 158 Z" fill="#1E293B" opacity="0.45"/><path d="M136 255 C142 188 258 188 264 255 Z" fill="#2563EB"/><circle cx="200" cy="106" r="36" fill="#FDE2C8"/><path d="M162 98 C164 62 236 62 238 98 C226 82 174 82 162 98 Z" fill="#1E1B24"/>${eyes}<path d="M191 122 Q200 129 209 122" fill="none" stroke="#B45309" stroke-width="2.2" stroke-linecap="round"/></g>${guide}</svg>`;
      }
      case "sailboat_good":
      case "sailboat_tilt":
      case "sailboat_edge": {
        const rot = sceneKey === "sailboat_tilt" ? 'transform="rotate(-6.5 200 125)"' : "";
        const boatX = sceneKey === "sailboat_edge" ? 344 : 252;
        const guide = sceneKey === "sailboat_tilt" ? `<line x1="20" y1="152" x2="380" y2="152" stroke="#FBBF24" stroke-width="1.3" stroke-dasharray="5 5" opacity="0.75"/>` : "";
        return `<svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="skyS_${sceneKey}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E1B4B"/><stop offset="58%" stop-color="#DB2777"/><stop offset="100%" stop-color="#FB923C"/></linearGradient></defs><rect width="400" height="250" fill="#0F172A"/><g ${rot}><rect x="-35" y="-35" width="470" height="190" fill="url(#skyS_${sceneKey})"/><circle cx="132" cy="118" r="26" fill="#FDE047" opacity="0.9"/><rect x="-35" y="152" width="470" height="135" fill="#1E3A8A"/><g transform="translate(${boatX}, 148)"><polygon points="0,-58 0,-6 34,-6" fill="#F8FAFC"/><polygon points="-4,-48 -4,-6 -26,-6" fill="#E2E8F0"/><polygon points="-32,-2 38,-2 26,9 -22,9" fill="#7C2D12"/></g></g>${guide}</svg>`;
      }
      case "coffee_good":
      case "coffee_blur": {
        const blur = sceneKey === "coffee_blur" ? 'filter="url(#mbFilter)"' : "";
        return `<svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg"><defs><filter id="mbFilter"><feGaussianBlur stdDeviation="3.4 0.9"/></filter></defs><rect width="400" height="250" fill="#1C1917"/><g ${blur}><rect x="30" y="24" width="145" height="165" rx="8" fill="#44403C" opacity="0.6"/><circle cx="315" cy="64" r="22" fill="#FBBF24" opacity="0.35"/><path d="M138 250 C145 190 255 190 262 250 Z" fill="#0D9488"/><circle cx="200" cy="112" r="34" fill="#FED7AA"/><path d="M165 104 C168 70 232 70 235 104 Z" fill="#292524"/><circle cx="187" cy="111" r="3.3" fill="#1C1917"/><circle cx="213" cy="111" r="3.3" fill="#1C1917"/><path d="M192 126 Q200 132 208 126" fill="none" stroke="#9A3412" stroke-width="2.2" stroke-linecap="round"/></g></svg>`;
      }
      case "screenshot_app":
        return `<svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="250" fill="#1C1C1E"/><rect width="400" height="26" fill="#2C2C2E"/><circle cx="16" cy="13" r="4.5" fill="#FF5F57"/><circle cx="30" cy="13" r="4.5" fill="#FEBC2E"/><circle cx="44" cy="13" r="4.5" fill="#28C840"/><rect x="0" y="26" width="92" height="224" fill="#232326"/><rect x="10" y="40" width="72" height="12" rx="6" fill="#0A84FF"/><rect x="10" y="60" width="62" height="8" rx="4" fill="#48484A"/><rect x="10" y="76" width="66" height="8" rx="4" fill="#48484A"/><rect x="10" y="92" width="54" height="8" rx="4" fill="#48484A"/><rect x="106" y="40" width="132" height="84" rx="10" fill="#2C2C2E"/><rect x="252" y="40" width="134" height="84" rx="10" fill="#2C2C2E"/><rect x="106" y="136" width="132" height="84" rx="10" fill="#2C2C2E"/><rect x="252" y="136" width="134" height="84" rx="10" fill="#2C2C2E"/><rect x="118" y="52" width="22" height="22" rx="6" fill="#0A84FF"/><rect x="264" y="52" width="22" height="22" rx="6" fill="#30D158"/><rect x="118" y="148" width="22" height="22" rx="6" fill="#FF9F0A"/><rect x="264" y="148" width="22" height="22" rx="6" fill="#BF5AF2"/><rect x="118" y="86" width="100" height="7" rx="3.5" fill="#E5E5EA"/><rect x="264" y="86" width="100" height="7" rx="3.5" fill="#E5E5EA"/><rect x="118" y="182" width="100" height="7" rx="3.5" fill="#E5E5EA"/><rect x="264" y="182" width="100" height="7" rx="3.5" fill="#E5E5EA"/><rect x="118" y="100" width="70" height="6" rx="3" fill="#636366"/><rect x="264" y="100" width="70" height="6" rx="3" fill="#636366"/></svg>`;
      case "screenshot_chat":
        return `<svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="250" fill="#000"/><rect x="130" y="0" width="140" height="250" fill="#111113"/><rect x="130" y="0" width="140" height="30" fill="#1C1C1E"/><circle cx="200" cy="15" r="7" fill="#64D2FF"/><rect x="140" y="44" width="78" height="22" rx="11" fill="#2C2C2E"/><rect x="182" y="74" width="78" height="22" rx="11" fill="#0A84FF"/><rect x="140" y="104" width="96" height="34" rx="12" fill="#2C2C2E"/><rect x="168" y="146" width="92" height="22" rx="11" fill="#0A84FF"/><rect x="140" y="176" width="64" height="22" rx="11" fill="#2C2C2E"/><rect x="140" y="222" width="120" height="18" rx="9" fill="#1C1C1E" stroke="#3A3A3C"/></svg>`;
      default:
        return `<svg viewBox="0 0 400 250" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="250" fill="#18181B"/></svg>`;
    }
  }

  function createInitialGroups() {
    return [
      {
        id: "dup-1", kind: "duplicates", title: "CauVang_BinhMinh", thumbScene: "bridge",
        photos: [
          { id: "d1-p1", name: "IMG_4082_Original.HEIC", sizeMb: 9.8, dims: "4032 × 3024", scene: "bridge", isKeep: true, selected: false },
          { id: "d1-p2", name: "IMG_4082_Copy.JPG", sizeMb: 4.2, dims: "4032 × 3024", scene: "bridge", isKeep: false, selected: true },
          { id: "d1-p3", name: "IMG_4082_Zalo_HD.JPG", sizeMb: 2.6, dims: "2560 × 1920", scene: "bridge", isKeep: false, selected: true },
        ],
      },
      {
        id: "dup-2", kind: "duplicates", title: "VinhHaLong_Kayak", thumbScene: "halong",
        photos: [
          { id: "d2-p1", name: "DSC_1190_Master.JPG", sizeMb: 11.2, dims: "6000 × 4000", scene: "halong", isKeep: true, selected: false },
          { id: "d2-p2", name: "DSC_1190_Backup.JPG", sizeMb: 7.2, dims: "6000 × 4000", scene: "halong", isKeep: false, selected: true },
        ],
      },
      {
        id: "dup-3", kind: "duplicates", title: "PhoCo_HoiAn_Dem", thumbScene: "hoian",
        photos: [
          { id: "d3-p1", name: "IMG_5510_iPhone16.HEIC", sizeMb: 8.4, dims: "4032 × 3024", scene: "hoian", isKeep: true, selected: false },
          { id: "d3-p2", name: "IMG_5510_Exported.PNG", sizeMb: 5.2, dims: "2048 × 1536", scene: "hoian", isKeep: false, selected: true },
        ],
      },
      {
        id: "sim-1", kind: "similars", title: "ChanDung_HoXuanHuong", thumbScene: "portrait_good", bestScore: 88.4,
        photos: [
          { id: "s1-p1", name: "IMG_8821_SharpOpen.HEIC", sizeMb: 8.6, dims: "4032 × 3024", scene: "portrait_good", isKeep: true, selected: false, aesthetic: 88.4, tech: 91.2, compBar: 92, faceBar: 95, tags: [{ key: "eyes_open_sharp", tone: "positive" }, { key: "level_horizon", tone: "positive" }] },
          { id: "s1-p2", name: "IMG_8822_Blink.HEIC", sizeMb: 8.1, dims: "4032 × 3024", scene: "portrait_blink", isKeep: false, selected: true, aesthetic: 54.2, tech: 84.0, compBar: 86, faceBar: 22, closedEyes: true, tags: [{ key: "eyes_closed", tone: "warn" }] },
          { id: "s1-p3", name: "IMG_8823_Tilted.HEIC", sizeMb: 7.9, dims: "4032 × 3024", scene: "portrait_tilt", isKeep: false, selected: true, aesthetic: 63.8, tech: 86.5, compBar: 44, faceBar: 88, tags: [{ key: "tilted_horizon", tone: "amber", deg: 6.3 }] },
        ],
      },
      {
        id: "sim-2", kind: "similars", title: "ThuyenBuom_HoangHon", thumbScene: "sailboat_good", bestScore: 91.0,
        photos: [
          { id: "s2-p1", name: "IMG_3051_Sailboat_Sharp.JPG", sizeMb: 8.0, dims: "4032 × 3024", scene: "sailboat_good", isKeep: true, selected: false, aesthetic: 91.0, tech: 92.4, compBar: 94, faceBar: null, tags: [{ key: "level_horizon", tone: "positive" }, { key: "rule_of_thirds", tone: "positive" }] },
          { id: "s2-p2", name: "IMG_3054_Sailboat_Tilted.JPG", sizeMb: 7.5, dims: "4032 × 3024", scene: "sailboat_tilt", isKeep: false, selected: true, aesthetic: 64.5, tech: 87.1, compBar: 41, faceBar: null, tags: [{ key: "tilted_horizon", tone: "amber", deg: 6.5 }] },
          { id: "s2-p3", name: "IMG_3055_Sailboat_Edge.JPG", sizeMb: 7.3, dims: "4032 × 3024", scene: "sailboat_edge", isKeep: false, selected: true, aesthetic: 68.2, tech: 79.4, compBar: 52, faceBar: null, tags: [{ key: "edge_subject", tone: "amber" }] },
        ],
      },
      {
        id: "sim-3", kind: "similars", title: "PhoCo_CaPheSang", thumbScene: "coffee_good", bestScore: 86.7,
        photos: [
          { id: "s3-p1", name: "IMG_2011_Portrait_Crisp.HEIC", sizeMb: 8.7, dims: "4032 × 3024", scene: "coffee_good", isKeep: true, selected: false, aesthetic: 86.7, tech: 89.5, compBar: 88, faceBar: 91, tags: [{ key: "eyes_open_sharp", tone: "positive" }, { key: "rule_of_thirds", tone: "positive" }] },
          { id: "s3-p2", name: "IMG_2012_MotionBlur.HEIC", sizeMb: 8.1, dims: "4032 × 3024", scene: "coffee_blur", isKeep: false, selected: true, aesthetic: 57.4, tech: 58.2, compBar: 78, faceBar: 44, tags: [{ key: "face_blurry", tone: "warn" }] },
        ],
      },
    ];
  }

  function createInitialFlat() {
    const mk = (tab, items) => items.map((it, i) => ({ selected: false, order: i, ...it, tab }));
    return {
      blurry: mk("blurry", [
        { id: "b-1", name: "IMG_6610_Shake.JPG", sizeMb: 5.4, dims: "4032 × 3024", scene: "halong", fx: "blur", blurScore: 18.6 },
        { id: "b-2", name: "IMG_6702_NightWalk.HEIC", sizeMb: 4.1, dims: "4032 × 3024", scene: "hoian", fx: "blur", blurScore: 24.3 },
        { id: "b-3", name: "IMG_6815_Motion.HEIC", sizeMb: 3.6, dims: "4032 × 3024", scene: "coffee_blur", blurScore: 31.9 },
      ]),
      screenshots: mk("screenshots", [
        { id: "sc-1", name: "Screenshot 2026-11-30 at 10.00.png", sizeMb: 1.2, dims: "2880 × 1800", scene: "screenshot_app" },
        { id: "sc-2", name: "IMG_7120_Chat.PNG", sizeMb: 0.8, dims: "1179 × 2556", scene: "screenshot_chat" },
      ]),
      large: mk("large", [
        { id: "l-1", name: "VID_2026_CauVang_4K.MOV", sizeMb: 412.6, dims: "3840 × 2160", scene: "bridge", video: true, duration: "2:14" },
        { id: "l-2", name: "VID_2026_HoangHon.MP4", sizeMb: 186.3, dims: "1920 × 1080", scene: "sailboat_good", video: true, duration: "0:48" },
        { id: "l-3", name: "DSC_1190_ProRAW.DNG", sizeMb: 74.9, dims: "8064 × 6048", scene: "halong" },
      ]),
    };
  }

  function withOrder(groups) {
    groups.forEach((g) => g.photos.forEach((p, i) => { p.order = i; }));
    return groups;
  }

  let currentLang = "vi";
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === "vi" || saved === "en") currentLang = saved;
  } catch {}

  const mockupState = {
    tab: "duplicates",
    viewMode: "single",
    activeGroupId: "dup-1",
    activePhotoId: "d1-p1",
    groups: withOrder(createInitialGroups()),
    flat: createInitialFlat(),
    bin: [],
    activeItem: {},
    toastTimer: null,
  };

  const fmtNum = (val, dec) => (currentLang === "vi" ? Number(val).toFixed(dec).replace(".", ",") : Number(val).toFixed(dec));
  const fmtMb = (val) => `${fmtNum(val, 1)} MB`;
  const getNested = (dict, key) => key.split(".").reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), dict);

  function applyLanguage(lang) {
    currentLang = lang === "en" ? "en" : "vi";
    const dict = I18N[currentLang];
    document.documentElement.lang = currentLang;
    try { localStorage.setItem(LANG_STORAGE_KEY, currentLang); } catch {}

    document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
      const active = btn.getAttribute("data-lang-btn") === currentLang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const val = getNested(dict, el.getAttribute("data-i18n"));
      if (typeof val === "string") el.textContent = val;
    });
    document.querySelectorAll("[data-i18n-content]").forEach((el) => {
      const val = getNested(dict, el.getAttribute("data-i18n-content"));
      if (typeof val === "string") el.setAttribute("content", val);
    });
    document.querySelectorAll("[data-i18n-title]").forEach((el) => {
      const val = getNested(dict, el.getAttribute("data-i18n-title"));
      if (typeof val === "string") el.setAttribute("title", val);
    });
    renderDownloadCount();
    renderMockup();
  }

  const FLAT_TABS = ["blurry", "screenshots", "large", "bin"];
  const isFlatTab = (tab) => FLAT_TABS.includes(tab);
  const sumMb = (arr) => arr.reduce((s, p) => s + p.sizeMb, 0);
  const CHECK_SVG = `<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#FFF" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
  const playSvg = (size) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg>`;
  const ICON_BIN = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13h4l1.5 2.5h5L16 13h4"/><path d="M5.5 6.5 4 13v4.5A1.5 1.5 0 0 0 5.5 19h13a1.5 1.5 0 0 0 1.5-1.5V13l-1.5-6.5A1.5 1.5 0 0 0 17 5.5H7a1.5 1.5 0 0 0-1.5 1Z"/></svg>`;
  const ICON_TRASH = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>`;

  // Renders a scene inside a frame div, applying the blur effect and video glyphs.
  function art(p, cls, inner = "") {
    return `<div class="${cls}${p.fx === "blur" ? " fx-blur" : ""}">${renderSceneSvg(p.scene)}${inner}</div>`;
  }

  const liveGroups = () => mockupState.groups.filter((g) => g.photos.length >= 2);

  function getFilteredGroups() {
    const groups = liveGroups();
    if (mockupState.tab === "duplicates") return groups.filter((g) => g.kind === "duplicates");
    if (mockupState.tab === "similars") return groups.filter((g) => g.kind === "similars");
    return groups.filter((g) => g.photos.some((p) => p.selected));
  }

  function getFlatItems(tab) {
    return tab === "bin" ? mockupState.bin.map((e) => e.item) : mockupState.flat[tab] || [];
  }

  function ensureValidMockupSelection(visibleGroups) {
    if (!visibleGroups.length) return null;
    let group = visibleGroups.find((g) => g.id === mockupState.activeGroupId) || visibleGroups[0];
    mockupState.activeGroupId = group.id;
    let photo = group.photos.find((p) => p.id === mockupState.activePhotoId) || group.photos[0];
    mockupState.activePhotoId = photo.id;
    return { group, photo };
  }

  function ensureActiveItem(tab, items) {
    if (!items.length) return null;
    const found = items.find((it) => it.id === mockupState.activeItem[tab]) || items[0];
    mockupState.activeItem[tab] = found.id;
    return found;
  }

  function formatTagLabel(tag, md) {
    const base = md.tags[tag.key] || tag.key;
    return tag.deg !== undefined ? `${base} • ${fmtNum(tag.deg, 1)}°` : base;
  }

  function showMockupToast(message) {
    const toastEl = document.getElementById("mockupToast");
    const toastTextEl = document.getElementById("mockupToastText");
    if (!toastEl || !toastTextEl) return;
    toastTextEl.textContent = message;
    // Restart the spring entrance on every new toast.
    toastEl.hidden = true;
    void toastEl.offsetWidth;
    toastEl.hidden = false;
    if (mockupState.toastTimer) clearTimeout(mockupState.toastTimer);
    mockupState.toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3200);
  }

  /* ---------- Bin actions ---------- */
  function moveSelectionToBin() {
    const tab = mockupState.tab;
    const moved = [];
    if (isFlatTab(tab)) {
      const list = mockupState.flat[tab];
      mockupState.flat[tab] = list.filter((it) => {
        if (!it.selected) return true;
        it.selected = false;
        moved.push({ item: it, origin: { type: "flat", tab } });
        return false;
      });
    } else {
      liveGroups().forEach((g) => {
        if (tab !== "selected" && g.kind !== tab) return;
        g.photos = g.photos.filter((p) => {
          if (!p.selected) return true;
          p.selected = false;
          moved.push({ item: p, origin: { type: "group", groupId: g.id } });
          return false;
        });
      });
    }
    return moved;
  }

  function restoreAllFromBin() {
    const count = mockupState.bin.length;
    mockupState.bin.forEach(({ item, origin }) => {
      if (origin.type === "flat") {
        mockupState.flat[origin.tab].push(item);
        mockupState.flat[origin.tab].sort((a, b) => a.order - b.order);
      } else {
        const g = mockupState.groups.find((x) => x.id === origin.groupId);
        if (g) { g.photos.push(item); g.photos.sort((a, b) => a.order - b.order); }
      }
    });
    mockupState.bin = [];
    return count;
  }

  function resetMockupData() {
    mockupState.groups = withOrder(createInitialGroups());
    mockupState.flat = createInitialFlat();
    mockupState.bin = [];
    mockupState.activeItem = {};
    mockupState.activeGroupId = "dup-1";
    mockupState.activePhotoId = "d1-p1";
  }

  /* ---------- Render ---------- */
  function renderMockup() {
    const dict = I18N[currentLang];
    const md = dict.mockupDynamic;
    const tab = mockupState.tab;
    const flatMode = isFlatTab(tab);
    const groups = liveGroups();
    const groupPhotos = groups.flatMap((g) => g.photos);
    const flatAll = ["blurry", "screenshots", "large"].flatMap((t) => mockupState.flat[t]);
    const everything = groupPhotos.concat(flatAll);
    const totalMb = sumMb(everything);
    const selectedAll = everything.filter((p) => p.selected);

    // Sidebar counts
    const setCount = (key, text) => {
      const el = document.querySelector(`[data-nav-count="${key}"]`);
      if (el) el.textContent = text;
    };
    setCount("duplicates", fmtMb(sumMb(groups.filter((g) => g.kind === "duplicates").flatMap((g) => g.photos))));
    setCount("similars", fmtMb(sumMb(groups.filter((g) => g.kind === "similars").flatMap((g) => g.photos))));
    ["blurry", "screenshots", "large"].forEach((t) => setCount(t, fmtMb(sumMb(mockupState.flat[t]))));
    setCount("selected", `${groupPhotos.filter((p) => p.selected).length} ${md.photosUnit}`);
    setCount("bin", String(mockupState.bin.length));

    document.querySelectorAll("[data-mockup-tab]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-mockup-tab") === tab);
    });
    document.querySelectorAll("[data-mockup-view]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-mockup-view") === mockupState.viewMode);
    });
    const compareLabel = document.getElementById("mockupCompareLabel");
    if (compareLabel) compareLabel.textContent = flatMode ? dict.mockup.viewGrid : dict.mockup.viewCompare;

    const selBytesEl = document.getElementById("mockupSelectedBytesLabel");
    const storageFill = document.getElementById("mockupStorageFill");
    const storageTotalEl = document.getElementById("mockupStorageTotal");
    if (selBytesEl) selBytesEl.textContent = fmtMb(sumMb(selectedAll));
    if (storageTotalEl) storageTotalEl.textContent = fmtMb(totalMb);
    if (storageFill) storageFill.style.width = `${Math.min(100, Math.max(4, (sumMb(selectedAll) / Math.max(totalMb, 1)) * 100)).toFixed(1)}%`;

    const tabTitleMap = {
      duplicates: dict.mockup.navDuplicates, similars: dict.mockup.navSimilars, selected: dict.mockup.navSelected,
      blurry: dict.mockup.navBlurry, screenshots: dict.mockup.navScreenshots, large: dict.mockup.navLarge, bin: dict.mockup.navBin,
    };
    const masterTitleEl = document.getElementById("mockupMasterTitle");
    const masterSubEl = document.getElementById("mockupMasterSubtitle");
    const groupListEl = document.getElementById("mockupGroupList");
    const metaEl = document.getElementById("mockupPhotoMeta");
    const stageEl = document.getElementById("mockupStage");
    if (masterTitleEl) masterTitleEl.textContent = tabTitleMap[tab];

    const aiBtn = document.getElementById("mockupAiScoreBtn");
    const restoreBtn = document.getElementById("mockupRestoreBtn");
    if (restoreBtn) restoreBtn.hidden = !(tab === "bin" && mockupState.bin.length > 0);

    let footerItems = [];
    let footerSelected = [];

    if (flatMode) {
      const items = getFlatItems(tab);
      const active = ensureActiveItem(tab, items);
      const inBin = tab === "bin";
      footerItems = items;
      footerSelected = inBin ? items : items.filter((it) => it.selected);
      if (aiBtn) aiBtn.hidden = true;
      if (masterSubEl) masterSubEl.textContent = `${items.length} ${md.itemsUnit} • ${fmtMb(sumMb(items))}`;

      if (groupListEl) {
        groupListEl.innerHTML = !items.length
          ? `<div class="mac-empty">${inBin ? md.emptyBin : md.emptyTab}</div>`
          : items.map((it) => {
              const isActive = active && active.id === it.id;
              const thumbExtra = it.video ? `<span class="mac-thumb-play">${playSvg(8)}</span>` : "";
              const right = it.selected && !inBin ? `<span class="mac-group-badge is-sel">✓ ${md.selectedForTrash}</span>` : `<span>${it.duration || it.dims}</span>`;
              return `<button type="button" class="mac-group-item ${isActive ? "is-active" : ""}" data-select-item="${it.id}">
                ${art(it, "mac-group-thumb", thumbExtra)}
                <div class="mac-group-info">
                  <div class="mac-group-name-row"><span class="mac-group-name">${it.name}</span><span class="mac-group-size">${fmtMb(it.sizeMb)}</span></div>
                  <div class="mac-group-sub-row">${right}</div>
                </div>
              </button>`;
            }).join("");
      }

      if (!active) {
        if (metaEl) metaEl.innerHTML = "";
        if (stageEl) stageEl.innerHTML = `<div class="mac-empty">${inBin ? md.emptyBin : md.emptyTab}</div>`;
      } else {
        const tag = inBin
          ? `<span class="mac-pill mac-pill-tech">${md.inBin}</span>`
          : tab === "blurry"
          ? `<span class="mac-pill mac-pill-amber">⚠ ${md.techLabel}: ${fmtNum(active.blurScore || 0, 1)}</span>`
          : tab === "screenshots"
          ? `<span class="mac-pill mac-pill-positive">${md.screenshotTag}</span>`
          : active.video
          ? `<span class="mac-pill mac-pill-positive">▶ Video • ${active.duration}</span>`
          : `<span class="mac-pill mac-pill-amber">${md.largeTag}</span>`;
        if (metaEl) metaEl.innerHTML = `<div class="mac-meta-file"><div class="mac-meta-filename">${active.name}</div><div class="mac-meta-specs">${fmtMb(active.sizeMb)} • ${active.dims}</div></div><div class="mac-meta-badges">${tag}</div>`;

        if (stageEl) {
          const toggle = (it, extraCls = "") => inBin ? "" : `<button type="button" class="mac-select-toggle mac-over ${it.selected ? "lg-tint is-checked" : "lg-btn"} ${extraCls}" data-toggle-item="${it.id}">
              <span class="mac-checkbox-box">${it.selected ? CHECK_SVG : ""}</span>
              <span>${it.selected ? md.selectedForTrash : md.keepingClickToSelect}</span>
            </button>`;
          if (mockupState.viewMode === "single") {
            const videoOverlay = active.video
              ? `<button type="button" class="mac-play-btn mac-over lg-btn" aria-label="Play">${playSvg(22)}</button><span class="mac-duration mac-over">${active.duration}</span>`
              : "";
            const idx = items.indexOf(active);
            const start = Math.max(0, Math.min(idx - 1, items.length - 3));
            const strip = items.slice(start, start + 3).map((it) => {
              const cls = [it.id === active.id ? "is-focused" : "", it.selected && !inBin ? "is-selected-trash" : ""].filter(Boolean).join(" ");
              return `<button type="button" class="mac-film-card ${cls}" data-select-item="${it.id}">
                ${art(it, "mac-film-thumb", it.video ? `<span class="mac-thumb-play">${playSvg(8)}</span>` : "")}
                <div class="mac-film-meta"><div class="mac-film-title">${it.name}</div><div class="mac-film-sub">${fmtMb(it.sizeMb)}${it.duration ? ` • ${it.duration}` : ""}</div></div>
              </button>`;
            }).join("");
            stageEl.innerHTML = `<div class="mac-single-canvas-wrap lg-fade-swap">
                ${toggle(active)}
                ${art(active, "mac-canvas-art", "")}
                ${videoOverlay}
              </div><div class="mac-filmstrip">${strip}</div>`;
          } else {
            const cards = items.map((it) => {
              const cls = it.selected && !inBin ? "is-selected-trash" : "";
              return `<div class="mac-compare-card ${cls}" ${inBin ? `data-select-item="${it.id}"` : `data-toggle-item="${it.id}"`}>
                ${art(it, "mac-compare-art", it.video ? `<span class="mac-duration">${it.duration}</span>` : "")}
                <div class="mac-compare-head"><span class="mac-compare-name">${it.name}</span>${inBin ? "" : `<span class="mac-checkbox-box ${it.selected ? "is-checked" : ""}">${it.selected ? CHECK_SVG : ""}</span>`}</div>
                <div class="mac-compare-sub">${fmtMb(it.sizeMb)} • ${it.dims}</div>
              </div>`;
            }).join("");
            stageEl.innerHTML = `<div class="mac-compare-grid lg-fade-swap">${cards}</div>`;
          }
        }
      }
    } else {
      const visibleGroups = getFilteredGroups();
      const activePair = ensureValidMockupSelection(visibleGroups);
      const visiblePhotos = visibleGroups.flatMap((g) => g.photos);
      footerItems = visiblePhotos;
      footerSelected = visiblePhotos.filter((p) => p.selected);
      if (masterSubEl) masterSubEl.textContent = `${visibleGroups.length} ${md.groupsUnit} • ${fmtMb(sumMb(visiblePhotos))}`;
      if (aiBtn) aiBtn.hidden = !(activePair && activePair.group.kind === "similars");

      if (groupListEl) {
        groupListEl.innerHTML = !visibleGroups.length
          ? `<div class="mac-empty">${tab === "selected" ? md.emptySelected : md.emptyTab}</div>`
          : visibleGroups.map((g) => {
              const isActive = activePair && activePair.group.id === g.id;
              const badge = g.kind === "similars"
                ? `<span class="mac-group-badge is-ai">✦ ${fmtNum(g.bestScore, 1)}</span>`
                : `<span class="mac-group-badge is-keep">✓ ${md.keepShort}</span>`;
              return `<button type="button" class="mac-group-item ${isActive ? "is-active" : ""}" data-select-group="${g.id}">
                <div class="mac-group-thumb">${renderSceneSvg(g.thumbScene)}</div>
                <div class="mac-group-info">
                  <div class="mac-group-name-row"><span class="mac-group-name">${g.title}</span><span class="mac-group-size">${fmtMb(sumMb(g.photos))}</span></div>
                  <div class="mac-group-sub-row"><span>${g.photos.length} ${md.photosUnit}</span>${badge}</div>
                </div>
              </button>`;
            }).join("");
      }

      if (!activePair) {
        if (metaEl) metaEl.innerHTML = "";
        if (stageEl) stageEl.innerHTML = `<div class="mac-empty">${tab === "selected" ? md.emptySelected : md.emptyTab}</div>`;
      } else {
        const { group, photo } = activePair;
        const isSim = group.kind === "similars";
        const renderTagPills = (tags) => (tags || []).map((t) => {
          const cls = t.tone === "positive" ? "mac-pill-positive" : t.tone === "warn" ? "mac-pill-warn" : "mac-pill-amber";
          return `<span class="mac-pill ${cls}">${t.tone === "positive" ? "✓ " : "⚠ "}${formatTagLabel(t, md)}</span>`;
        }).join("");

        const badgesHtml = !isSim
          ? (photo.isKeep
              ? `<span class="mac-pill mac-pill-keep">${md.recommendedKeepLargest}</span>`
              : `<span class="mac-pill mac-pill-tech">${photo.selected ? md.selectedForTrash : md.keepingClickToSelect}</span>`)
          : `<span class="mac-pill mac-pill-ai">✦ ${fmtNum(photo.aesthetic, 1)} / 100</span>
             <span class="mac-pill mac-pill-tech">★ ${md.techLabel} ${fmtNum(photo.tech, 1)}</span>${renderTagPills(photo.tags)}`;

        if (metaEl) {
          metaEl.innerHTML = `<div class="mac-meta-file"><div class="mac-meta-filename">${photo.name}</div><div class="mac-meta-specs">${fmtMb(photo.sizeMb)} • ${photo.dims}</div></div><div class="mac-meta-badges">${badgesHtml}</div>`;
        }

        if (stageEl) {
          if (mockupState.viewMode === "single") {
            const overlayScore = isSim ? `<div class="mac-overlay-score mac-over">✦ ${fmtNum(photo.aesthetic, 1)} / 100</div>` : "";
            const filmstrip = group.photos.map((p) => {
              const cls = [p.id === photo.id ? "is-focused" : "", p.isKeep ? "is-keep-best" : "", p.selected ? "is-selected-trash" : ""].filter(Boolean).join(" ");
              const sub = !isSim
                ? (p.isKeep ? `${fmtMb(p.sizeMb)} • ✓ ${md.keepShort}` : fmtMb(p.sizeMb))
                : `✦ ${fmtNum(p.aesthetic, 1)} • ${p.tags && p.tags[0] ? formatTagLabel(p.tags[0], md) : ""}`;
              return `<button type="button" class="mac-film-card ${cls}" data-select-photo="${p.id}">
                <div class="mac-film-thumb">${renderSceneSvg(p.scene)}</div>
                <div class="mac-film-meta"><div class="mac-film-title">${p.name}</div><div class="mac-film-sub">${sub}</div></div>
              </button>`;
            }).join("");

            stageEl.innerHTML = `<div class="mac-single-canvas-wrap lg-fade-swap">
              <button type="button" class="mac-select-toggle mac-over ${photo.selected ? "lg-tint is-checked" : "lg-btn"}" data-toggle-trash="${photo.id}">
                <span class="mac-checkbox-box">${photo.selected ? CHECK_SVG : ""}</span>
                <span>${photo.selected ? md.selectedForTrash : md.keepingClickToSelect}</span>
              </button>${overlayScore}
              <div class="mac-canvas-art">${renderSceneSvg(photo.scene)}</div>
            </div><div class="mac-filmstrip">${filmstrip}</div>`;
          } else {
            const cards = group.photos.map((p) => {
              const cls = [p.isKeep ? "is-keep-best" : "", p.selected ? "is-selected-trash" : ""].filter(Boolean).join(" ");
              const detail = !isSim
                ? (p.isKeep ? `<span class="mac-pill mac-pill-keep" style="align-self:flex-start;">${md.recommendedKeepLargest}</span>` : `<span class="mac-pill mac-pill-tech" style="align-self:flex-start;">${fmtMb(p.sizeMb)}</span>`)
                : `<div style="display:flex;flex-wrap:wrap;gap:5px;"><span class="mac-pill mac-pill-ai">✦ ${fmtNum(p.aesthetic, 1)}</span>${renderTagPills(p.tags)}</div>
                   <div class="mac-metric-bars">
                     <div class="mac-bar-row"><span class="mac-bar-label">${md.compBarLabel}</span><div class="mac-bar-track"><div class="mac-bar-fill" style="width:${p.compBar}%;background:#5E5CE6;"></div></div></div>
                     ${p.faceBar !== null ? `<div class="mac-bar-row"><span class="mac-bar-label">${md.faceBarLabel}</span><div class="mac-bar-track"><div class="mac-bar-fill" style="width:${p.faceBar}%;background:${p.closedEyes ? "#FF453A" : "#30D158"};"></div></div></div>` : ""}
                   </div>`;
              return `<div class="mac-compare-card ${cls}" data-toggle-trash="${p.id}">
                <div class="mac-compare-art">${renderSceneSvg(p.scene)}</div>
                <div class="mac-compare-head"><span class="mac-compare-name">${p.name}</span><span class="mac-checkbox-box ${p.selected ? "is-checked" : ""}">${p.selected ? CHECK_SVG : ""}</span></div>
                <div class="mac-compare-sub">${fmtMb(p.sizeMb)} • ${p.dims}</div>${detail}
              </div>`;
            }).join("");
            stageEl.innerHTML = `<div class="mac-compare-grid lg-fade-swap">${cards}</div>`;
          }
        }
      }
    }

    // Footer: one primary action, like the app.
    const footerSummaryEl = document.getElementById("mockupFooterSummary");
    const trashBtn = document.getElementById("mockupTrashBtn");
    const trashBtnLabelEl = document.getElementById("mockupTrashBtnLabel");
    const trashBtnIconEl = document.getElementById("mockupTrashBtnIcon");
    const unit = flatMode ? md.itemsUnit : md.photosUnit;
    if (footerSummaryEl) footerSummaryEl.textContent = `${md.footerTotalPrefix}: ${fmtMb(sumMb(footerItems))} • ${footerItems.length} ${unit}`;
    if (trashBtn && trashBtnLabelEl && trashBtnIconEl) {
      const isBin = tab === "bin";
      trashBtn.classList.toggle("lg-red", isBin);
      trashBtnIconEl.innerHTML = isBin ? ICON_TRASH : ICON_BIN;
      trashBtnLabelEl.textContent = `${isBin ? md.emptyBinPrefix : md.moveToBinPrefix} (${fmtMb(sumMb(footerSelected))})`;
      trashBtn.disabled = footerSelected.length === 0;
    }

    updateLiquidThumbs(true);
  }

  /* =====================================================================
     Liquid Glass engine (same model as the desktop app)
     - Sliding lens: one absolutely-positioned thumb per container, moved
       with transform and stretched along its travel like a droplet.
     - Pointer: one passive, rAF-coalesced listener writes CSS variables on
       the element under the pointer only (specular, rim angle, press jelly).
     ===================================================================== */
  const reduceMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function placeThumb(container, animate) {
    const thumb = container.querySelector(":scope > [data-thumb]");
    if (!thumb) return;
    const target = container.querySelector(":scope > .is-active");
    if (!target || target.offsetParent === null) {
      thumb.setAttribute("data-hidden", "");
      thumb._lg = null;
      return;
    }
    const x = target.offsetLeft, y = target.offsetTop, w = target.offsetWidth, h = target.offsetHeight;
    const prev = thumb._lg;
    if (prev && prev.x === x && prev.y === y && prev.w === w && prev.h === h) return;
    const instant = !animate || !prev;
    if (instant) thumb.setAttribute("data-instant", "");
    thumb.style.setProperty("--lg-x0", `${x}px`);
    thumb.style.setProperty("--lg-y0", `${y}px`);
    thumb.style.setProperty("--lg-w", `${w}px`);
    thumb.style.setProperty("--lg-h", `${h}px`);
    thumb.removeAttribute("data-hidden");
    if (instant) {
      void thumb.offsetWidth;
      thumb.removeAttribute("data-instant");
    } else if (typeof thumb.animate === "function" && !reduceMotion()) {
      const axisY = container.getAttribute("data-thumb-axis") === "y" && Math.abs(y - prev.y) > Math.abs(x - prev.x);
      const dist = axisY ? Math.abs(y - prev.y) : Math.abs(x - prev.x);
      if (dist > 1) {
        const size = axisY ? h : w;
        const s = Math.min(0.32, (dist / Math.max(size, 1)) * 0.14 + 0.06);
        const mid = axisY ? `${1 - s * 0.12} ${1 + s * 0.9}` : `${1 + s} ${1 - s * 0.45}`;
        thumb.animate([{ scale: "1 1" }, { scale: mid, offset: 0.32 }, { scale: "1 1" }], { duration: 560, easing: "cubic-bezier(0.3, 0.7, 0.2, 1)" });
      }
    }
    thumb._lg = { x, y, w, h };
  }

  function updateLiquidThumbs(animate) {
    document.querySelectorAll("[data-thumb]").forEach((t) => placeThumb(t.parentElement, animate));
    // A row that just became active hands over to the tinted lens.
    document.querySelectorAll("[data-hover-lens]").forEach((lens) => {
      if (lens._item && lens._item.classList.contains("is-active")) lens.setAttribute("data-hidden", "");
    });
  }

  // Faint glass droplet that glides to the hovered row (delegated, no re-render).
  function initHoverLenses() {
    document.querySelectorAll("[data-hover-lens]").forEach((lens) => {
      const container = lens.parentElement;
      let visible = false;
      const hide = () => { lens._item = null; visible = false; lens.setAttribute("data-hidden", ""); };
      container.addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch") return;
        const item = e.target instanceof Element ? e.target.closest(".mac-nav-item") : null;
        if (!item || !container.contains(item)) { if (lens._item) hide(); return; }
        if (item === lens._item) return;
        lens._item = item;
        if (item.classList.contains("is-active")) { visible = false; lens.setAttribute("data-hidden", ""); return; }
        if (!visible) lens.setAttribute("data-instant", "");
        lens.style.setProperty("--lg-x0", `${item.offsetLeft}px`);
        lens.style.setProperty("--lg-y0", `${item.offsetTop}px`);
        lens.style.setProperty("--lg-w", `${item.offsetWidth}px`);
        lens.style.setProperty("--lg-h", `${item.offsetHeight}px`);
        if (!visible) { void lens.offsetWidth; lens.removeAttribute("data-instant"); }
        lens.removeAttribute("data-hidden");
        visible = true;
      }, { passive: true });
      container.addEventListener("pointerleave", hide, { passive: true });
    });
  }

  function initLiquidPointer() {
    const SELECTOR = ".lg-btn, .lg-tint, .btn";
    let hoverEl = null, hoverRect = null, press = null, frame = 0, lastX = 0, lastY = 0, lastTarget = null;
    let paneEl = null, paneRect = null;
    // Sheen + rim direction on the glass pane under the pointer.
    const pane = (t, x, y) => {
      const el = t instanceof Element ? t.closest("[data-lg-pane]") : null;
      if (el !== paneEl) {
        if (paneEl) paneEl.style.removeProperty("--lg-angle");
        paneEl = el;
        paneRect = el ? el.getBoundingClientRect() : null;
      }
      if (!paneEl) return;
      const r = paneRect || (paneRect = paneEl.getBoundingClientRect());
      const lx = x - r.left, ly = y - r.top;
      paneEl.style.setProperty("--lg-px", `${lx.toFixed(0)}px`);
      paneEl.style.setProperty("--lg-py", `${ly.toFixed(0)}px`);
      paneEl.style.setProperty("--lg-angle", `${((Math.atan2(lx - r.width / 2, -(ly - r.height / 2)) * 180) / Math.PI).toFixed(0)}deg`);
    };
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const find = (t) => {
      if (!(t instanceof Element)) return null;
      const el = t.closest(SELECTOR);
      return el && !el.disabled ? el : null;
    };
    const light = (el, r, x, y) => {
      const lx = x - r.left, ly = y - r.top;
      el.style.setProperty("--lg-x", `${lx.toFixed(1)}px`);
      el.style.setProperty("--lg-y", `${ly.toFixed(1)}px`);
      const ang = (Math.atan2(lx - r.width / 2, -(ly - r.height / 2)) * 180) / Math.PI;
      el.style.setProperty("--lg-angle", `${ang.toFixed(1)}deg`);
    };
    const jelly = (p, x, y) => {
      if (reduceMotion()) return;
      const dx = x - p.sx, dy = y - p.sy;
      const fx = clamp(Math.abs(dx) / Math.max(p.r.width, 1), 0, 1);
      const fy = clamp(Math.abs(dy) / Math.max(p.r.height, 1), 0, 1);
      const st = p.el.style;
      st.setProperty("--lg-tx", `${clamp(dx * 0.22, -7, 7).toFixed(2)}px`);
      st.setProperty("--lg-ty", `${clamp(dy * 0.22, -5, 5).toFixed(2)}px`);
      st.setProperty("--lg-sx", (p.swell + fx * 0.07 - fy * 0.035).toFixed(4));
      st.setProperty("--lg-sy", (p.swell + fy * 0.07 - fx * 0.035).toFixed(4));
    };
    const flush = () => {
      frame = 0;
      pane(lastTarget, lastX, lastY);
      if (press) { light(press.el, press.r, lastX, lastY); jelly(press, lastX, lastY); return; }
      const el = find(lastTarget);
      if (el !== hoverEl) {
        if (hoverEl) hoverEl.style.removeProperty("--lg-angle");
        hoverEl = el;
        hoverRect = el ? el.getBoundingClientRect() : null;
      }
      if (hoverEl) light(hoverEl, hoverRect || (hoverRect = hoverEl.getBoundingClientRect()), lastX, lastY);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(flush); };
    document.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch" && !press) return;
      lastX = e.clientX; lastY = e.clientY; lastTarget = e.target; schedule();
    }, { passive: true });
    document.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const el = find(e.target);
      if (!el) return;
      const r = el.getBoundingClientRect();
      const swell = r.width < 44 ? 1.1 : r.width < 140 ? 1.05 : r.width < 320 ? 1.03 : 1.012;
      press = { el, r, sx: e.clientX, sy: e.clientY, id: e.pointerId, swell };
      el.setAttribute("data-lg-pressed", "");
      lastX = e.clientX; lastY = e.clientY;
      light(el, r, lastX, lastY); jelly(press, lastX, lastY);
    }, { passive: true, capture: true });
    const release = (e) => {
      if (!press || (e && e.pointerId !== undefined && e.pointerId !== press.id)) return;
      const el = press.el;
      press = null;
      el.removeAttribute("data-lg-pressed");
      ["--lg-tx", "--lg-ty", "--lg-sx", "--lg-sy"].forEach((k) => el.style.removeProperty(k));
      hoverRect = null;
      schedule();
    };
    document.addEventListener("pointerup", release, { passive: true, capture: true });
    document.addEventListener("pointercancel", release, { passive: true, capture: true });
    window.addEventListener("blur", () => release(), { passive: true });
    document.addEventListener("scroll", () => { hoverRect = null; paneRect = null; }, { passive: true, capture: true });
    window.addEventListener("resize", () => { hoverRect = null; paneRect = null; }, { passive: true });
  }

  function applyVisitorOsHighlight() {
    const isWin = typeof navigator !== "undefined" && typeof navigator.userAgent === "string" && navigator.userAgent.includes("Win");
    if (!isWin) return;
    const heroActions = document.getElementById("heroActions");
    const dmgBtn = heroActions ? heroActions.querySelector("[data-download-dmg]") : null;
    const winBtn = heroActions ? heroActions.querySelector("[data-download-win]") : null;
    if (dmgBtn && winBtn) {
      dmgBtn.classList.remove("btn-primary");
      dmgBtn.classList.add("btn-secondary");
      winBtn.classList.remove("btn-secondary");
      winBtn.classList.add("btn-primary");
      heroActions.insertBefore(winBtn, dmgBtn);
    }
    const navBtn = document.querySelector(".site-nav [data-nav-download]");
    if (navBtn) {
      navBtn.removeAttribute("data-download-dmg");
      navBtn.setAttribute("data-download-win", "");
      const navIcon = navBtn.querySelector("svg");
      if (navIcon) {
        navIcon.innerHTML = '<rect x="3" y="3" width="8.2" height="8.2" rx="1.2"/><rect x="12.8" y="3" width="8.2" height="8.2" rx="1.2"/><rect x="3" y="12.8" width="8.2" height="8.2" rx="1.2"/><rect x="12.8" y="12.8" width="8.2" height="8.2" rx="1.2"/>';
      }
    }
  }

  function renderDownloadCount() {
    const wrap = document.getElementById("heroDownloadsWrap");
    const textEl = document.getElementById("heroDownloadsText");
    if (!wrap || !textEl) return;
    if (releaseState.downloadCount > 0) {
      const formatted = releaseState.downloadCount.toLocaleString(currentLang === "vi" ? "vi-VN" : "en-US");
      textEl.textContent = `${formatted} ${I18N[currentLang].hero.downloadsUnit}`;
      wrap.hidden = false;
    } else {
      wrap.hidden = true;
    }
  }

  function applyReleaseStateToDom() {
    document.querySelectorAll("[data-download-dmg]").forEach((el) => el.setAttribute("href", releaseState.dmgUrl));
    document.querySelectorAll("[data-download-zip]").forEach((el) => el.setAttribute("href", releaseState.zipUrl));
    document.querySelectorAll("[data-download-win]").forEach((el) => {
      el.setAttribute("href", releaseState.winUrl);
      el.setAttribute("title", `Windows 10/11 (x64) • ${releaseState.winSizeLabel}`);
    });
    document.querySelectorAll("[data-github-link]").forEach((el) => el.setAttribute("href", releaseState.githubUrl));
    document.querySelectorAll("[data-release-version]").forEach((el) => { el.textContent = releaseState.version; });
    renderDownloadCount();
  }

  async function resolveLatestGitHubRelease() {
    if (!SITE_CONFIG.autoFetchLatestRelease || !SITE_CONFIG.githubRepo) return;
    const headers = { Accept: "application/vnd.github+json" };
    try {
      let published = [];
      try {
        const res = await fetch(
          `https://api.github.com/repos/${SITE_CONFIG.githubRepo}/releases?per_page=100`,
          { headers }
        );
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            published = data.filter((r) => r && !r.draft);
          }
        }
      } catch {}

      if (!published.length) {
        const fallbackRes = await fetch(
          `https://api.github.com/repos/${SITE_CONFIG.githubRepo}/releases/latest`,
          { headers }
        );
        if (!fallbackRes.ok) return;
        const latest = await fallbackRes.json();
        if (latest && !latest.draft) {
          published = [latest];
        }
      }

      if (!published.length) return;

      const release = published.find((r) => !r.prerelease) || published[0];
      if (release && typeof release.tag_name === "string" && release.tag_name.trim()) {
        const tag = release.tag_name.trim();
        releaseState.version = tag.startsWith("v") ? tag : `v${tag}`;
      }
      if (release && Array.isArray(release.assets)) {
        const dmg = release.assets.find((a) => a && typeof a.name === "string" && a.name.toLowerCase().endsWith(".dmg"));
        const zip = release.assets.find((a) => a && typeof a.name === "string" && a.name.toLowerCase().endsWith(".zip"));
        const win =
          release.assets.find((a) => a && typeof a.name === "string" && /\.exe$/i.test(a.name)) ||
          release.assets.find((a) => a && typeof a.name === "string" && /\.(exe|msi)$/i.test(a.name));
        if (dmg && dmg.browser_download_url) releaseState.dmgUrl = dmg.browser_download_url;
        if (zip && zip.browser_download_url) releaseState.zipUrl = zip.browser_download_url;
        if (win && win.browser_download_url) {
          releaseState.winUrl = win.browser_download_url;
          if (typeof win.size === "number" && win.size > 0) {
            releaseState.winSizeLabel = `~${Math.max(1, Math.round(win.size / (1024 * 1024)))} MB`;
          }
        }
      }
      const totalDownloads = published.reduce((sum, rel) => {
        if (!rel || !Array.isArray(rel.assets)) return sum;
        return (
          sum +
          rel.assets.reduce(
            (relSum, a) => relSum + (a && typeof a.download_count === "number" ? a.download_count : 0),
            0
          )
        );
      }, 0);
      if (totalDownloads > 0) releaseState.downloadCount = totalDownloads;
      applyReleaseStateToDom();
    } catch {}
  }

  async function copyTextSafe(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try { await navigator.clipboard.writeText(text); return true; } catch {}
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:-9999px;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch { return false; }
  }

  function bindEvents() {
    document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
      btn.addEventListener("click", () => applyLanguage(btn.getAttribute("data-lang-btn")));
    });

    document.querySelectorAll("[data-mockup-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mockupState.tab = btn.getAttribute("data-mockup-tab");
        if (!isFlatTab(mockupState.tab)) {
          const visible = getFilteredGroups();
          if (visible.length) {
            mockupState.activeGroupId = visible[0].id;
            mockupState.activePhotoId = visible[0].photos[0].id;
          }
        }
        renderMockup();
      });
    });

    const winEl = document.getElementById("mockupWindow");
    const collapseBtn = document.getElementById("mockupSidebarToggle");
    const expandBtn = document.getElementById("mockupSidebarExpand");
    if (winEl && collapseBtn) collapseBtn.addEventListener("click", () => { winEl.classList.add("is-sidebar-collapsed"); updateLiquidThumbs(false); });
    if (winEl && expandBtn) expandBtn.addEventListener("click", () => { winEl.classList.remove("is-sidebar-collapsed"); updateLiquidThumbs(false); });

    document.querySelectorAll("[data-mockup-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mockupState.viewMode = btn.getAttribute("data-mockup-view");
        renderMockup();
      });
    });

    if (winEl) {
      winEl.addEventListener("click", (e) => {
        const groupBtn = e.target.closest("[data-select-group]");
        if (groupBtn) {
          const found = mockupState.groups.find((g) => g.id === groupBtn.getAttribute("data-select-group"));
          if (found) { mockupState.activeGroupId = found.id; mockupState.activePhotoId = found.photos[0].id; renderMockup(); }
          return;
        }
        const photoBtn = e.target.closest("[data-select-photo]");
        if (photoBtn) {
          mockupState.activePhotoId = photoBtn.getAttribute("data-select-photo");
          renderMockup();
          return;
        }
        const itemToggle = e.target.closest("[data-toggle-item]");
        if (itemToggle) {
          const id = itemToggle.getAttribute("data-toggle-item");
          const it = getFlatItems(mockupState.tab).find((x) => x.id === id);
          if (it) { it.selected = !it.selected; mockupState.activeItem[mockupState.tab] = id; renderMockup(); }
          return;
        }
        const itemBtn = e.target.closest("[data-select-item]");
        if (itemBtn) {
          mockupState.activeItem[mockupState.tab] = itemBtn.getAttribute("data-select-item");
          renderMockup();
          return;
        }
        const toggleBtn = e.target.closest("[data-toggle-trash]");
        if (toggleBtn) {
          const pid = toggleBtn.getAttribute("data-toggle-trash");
          mockupState.groups.forEach((g) => g.photos.forEach((p) => {
            if (p.id === pid) { p.selected = !p.selected; mockupState.activePhotoId = p.id; }
          }));
          renderMockup();
        }
      });
    }

    const autoBtn = document.getElementById("mockupAutoSelectBtn");
    if (autoBtn) {
      autoBtn.addEventListener("click", () => {
        const md = I18N[currentLang].mockupDynamic;
        const tab = mockupState.tab;
        if (tab === "bin") return;
        if (isFlatTab(tab)) {
          mockupState.flat[tab].forEach((it) => { it.selected = true; });
          renderMockup();
          showMockupToast(md.toastAutoSelectedFlat);
          return;
        }
        mockupState.groups.forEach((g) => g.photos.forEach((p) => { p.selected = !p.isKeep; }));
        renderMockup();
        showMockupToast(md.toastAutoSelected);
      });
    }

    const aiBtn = document.getElementById("mockupAiScoreBtn");
    if (aiBtn) aiBtn.addEventListener("click", () => showMockupToast(I18N[currentLang].mockupDynamic.toastAiInfo));

    const trashBtn = document.getElementById("mockupTrashBtn");
    if (trashBtn) {
      trashBtn.addEventListener("click", () => {
        const md = I18N[currentLang].mockupDynamic;
        if (mockupState.tab === "bin") {
          const n = mockupState.bin.length;
          if (!n) return;
          const mb = fmtMb(sumMb(mockupState.bin.map((e) => e.item)));
          mockupState.bin = [];
          renderMockup();
          showMockupToast(md.toastEmptied(n, mb));
          return;
        }
        const moved = moveSelectionToBin();
        if (!moved.length) { showMockupToast(md.toastNothing); return; }
        mockupState.bin.push(...moved);
        renderMockup();
        showMockupToast(md.toastBinned(moved.length, fmtMb(sumMb(moved.map((e) => e.item)))));
      });
    }

    const restoreBtn = document.getElementById("mockupRestoreBtn");
    if (restoreBtn) {
      restoreBtn.addEventListener("click", () => {
        const n = restoreAllFromBin();
        renderMockup();
        if (n) showMockupToast(I18N[currentLang].mockupDynamic.toastRestored(n));
      });
    }

    const resetBtn = document.getElementById("mockupResetBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        resetMockupData();
        renderMockup();
        showMockupToast(I18N[currentLang].mockupDynamic.toastReset);
      });
    }

    window.addEventListener("resize", () => updateLiquidThumbs(false), { passive: true });

    // Every copy button copies the <code> named by its data-copy-target.
    document.querySelectorAll("[data-copy-target]").forEach((btn) => {
      const label = btn.querySelector("[data-copy-label]");
      let timer = null;
      btn.addEventListener("click", async () => {
        const cmdEl = document.getElementById(btn.getAttribute("data-copy-target"));
        if (!cmdEl || !(await copyTextSafe(cmdEl.textContent.trim()))) return;
        btn.classList.add("is-copied");
        if (label) label.textContent = I18N[currentLang].install.btnCopied;
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          btn.classList.remove("is-copied");
          if (label) label.textContent = I18N[currentLang].install.btnCopy;
        }, 2200);
      });
    });

    const revealEls = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window) {
      const obs = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) { entry.target.classList.add("is-visible"); obs.unobserve(entry.target); }
        });
      }, { threshold: 0.08 });
      revealEls.forEach((el) => obs.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add("is-visible"));
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    applyVisitorOsHighlight();
    applyReleaseStateToDom();
    bindEvents();
    initLiquidPointer();
    initHoverLenses();
    applyLanguage(currentLang);
    resolveLatestGitHubRelease();
    // Web fonts / images can shift label widths after first paint.
    window.addEventListener("load", () => updateLiquidThumbs(false), { once: true });
  });
})();
