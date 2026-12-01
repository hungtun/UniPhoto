import { useEffect, useState } from "react";
import { type PhotoItem, openPhotoOnMacApi } from "../api/PhotoApi";
import { useI18n } from "../i18n/I18nContext";
import { IconVideo } from "./MacIcons";

export interface InlineVideoPlayerProps {
  photo: PhotoItem;
  autoPlay?: boolean;
  compact?: boolean;
  className?: string;
  onOpenExternal?: () => void;
}

export default function InlineVideoPlayer({
  photo,
  autoPlay = false,
  compact = false,
  className,
  onOpenExternal,
}: InlineVideoPlayerProps) {
  const { t } = useI18n();
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [photo.id]);

  const videoSrc =
    photo.media_url ||
    photo.thumbnail_url.replace(/\/thumbnail(?:\?.*)?$/, "/media");
  const posterUrl = `${photo.thumbnail_url}${
    photo.thumbnail_url.includes("?") ? "&" : "?"
  }size=1200`;

  if (!hasError) {
    return (
      <video
        key={photo.id}
        src={videoSrc}
        poster={posterUrl}
        controls
        playsInline
        autoPlay={autoPlay}
        preload="metadata"
        onError={() => setHasError(true)}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className={
          className || "max-h-full max-w-full rounded-lg bg-black outline-none"
        }
      />
    );
  }

  const handleOpenExternal =
    onOpenExternal ?? (() => void openPhotoOnMacApi(photo.id, "preview"));

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className={`relative w-full h-full flex flex-col items-center justify-center ${
        compact ? "gap-2 p-3" : "gap-3 p-4"
      } text-center bg-[#121214] rounded-lg overflow-hidden`}
    >
      <img
        src={posterUrl}
        alt={photo.file_name}
        draggable={false}
        className="absolute inset-0 w-full h-full object-contain opacity-25 pointer-events-none select-none"
      />
      <div className="absolute inset-0 bg-black/45 pointer-events-none" />

      <div
        className={`relative z-10 flex flex-col items-center ${
          compact ? "gap-2 max-w-[260px]" : "gap-3 max-w-[320px]"
        }`}
      >
        <div
          className={`${
            compact ? "w-9 h-9 rounded-xl" : "w-11 h-11 rounded-2xl"
          } bg-white/10 border border-white/15 backdrop-blur-md flex items-center justify-center text-white/90`}
        >
          <IconVideo className={compact ? "w-5 h-5" : "w-6 h-6"} />
        </div>

        <p
          className={`${
            compact ? "text-[12px]" : "text-[13px]"
          } font-medium text-white/90 leading-snug`}
        >
          {t.results.videoUnsupportedInline}
        </p>

        <button
          type="button"
          onClick={handleOpenExternal}
          className={`bg-[#007AFF] hover:bg-[#0A84FF] active:bg-[#0062CC] text-white font-medium rounded-lg transition-colors cursor-pointer shadow-sm ${
            compact ? "px-3 py-1.5 text-[12px]" : "px-4 py-2 text-[13px]"
          }`}
        >
          {t.results.videoOpenExternal}
        </button>
      </div>
    </div>
  );
}
