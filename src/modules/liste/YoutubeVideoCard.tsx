import React, { useCallback } from 'react';
import { Clock, Play } from 'lucide-react';
import { Skeleton } from '../../core/ui/Skeleton';
import { YoutubeMeta } from './types';
import { formatVideoDuration, getYoutubeThumbnailUrl } from './youtube';
import { useYoutubeMetadata } from './youtubeMetadataService';
import { updateListItemYoutubeMeta } from './listeService';

interface YoutubeVideoCardProps {
  videoId: string;
  watchUrl: string;
  initialMeta?: YoutubeMeta;
  extraText?: string;
  listCode?: string;
  itemId?: string;
  compact?: boolean;
  footerRight?: React.ReactNode;
}

const persistedSignatures = new Set<string>();

function getTitleSizeClasses(length: number, compact: boolean): string {
  if (compact) {
    return length > 60
      ? 'text-[10px] sm:text-[11px] leading-tight'
      : 'text-[11px] sm:text-xs leading-snug';
  }
  return length > 60
    ? 'text-[11px] sm:text-xs leading-snug'
    : 'text-xs sm:text-sm leading-snug';
}

/**
 * Card compatta per voci lista contenenti un link YouTube:
 * - In Liste (compact=false): layout orizzontale con thumbnail a sinistra e titolo/durata a destra
 * - In Home (compact=true): layout verticale con thumbnail a tutta larghezza sopra e titolo/durata sotto
 * - In entrambe le viste il link testuale viene nascosto e il tap sulla thumbnail apre YouTube
 */
export const YoutubeVideoCard: React.FC<YoutubeVideoCardProps> = ({
  videoId,
  watchUrl,
  initialMeta,
  extraText,
  listCode,
  itemId,
  compact = false,
  footerRight,
}) => {
  const handlePersist = useCallback(
    (resolved: YoutubeMeta) => {
      if (!listCode || !itemId) return;
      const sig = `${listCode}:${itemId}:${resolved.title || ''}:${resolved.durationSeconds || 0}`;
      if (persistedSignatures.has(sig)) return;
      persistedSignatures.add(sig);
      updateListItemYoutubeMeta(listCode, itemId, resolved).catch(() => {
        persistedSignatures.delete(sig);
      });
    },
    [listCode, itemId]
  );

  const { meta, isLoadingMeta } = useYoutubeMetadata(videoId, initialMeta, handlePersist);
  const displayTitle = meta?.title || 'Video YouTube';
  const durationLabel = formatVideoDuration(meta?.durationSeconds);
  const titleClasses = getTitleSizeClasses(displayTitle.length, compact);

  return (
    <div className={`flex min-w-0 flex-1 ${compact ? 'flex-col gap-1.5 w-full' : 'items-start gap-2.5'}`}>
      {/* Thumbnail cliccabile (sopra in Home, a sinistra in Liste) */}
      <a
        href={watchUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        aria-label={`Apri video su YouTube: ${displayTitle}`}
        className={`relative shrink-0 rounded-lg overflow-hidden border border-border-strong bg-surface-3/60 aspect-video block group/thumb focus-visible:ring-2 focus-visible:ring-primary ${
          compact ? 'w-full sm:max-h-28' : 'w-[88px] sm:w-28 mt-0.5'
        }`}
      >
        <img
          src={getYoutubeThumbnailUrl(videoId)}
          alt={displayTitle}
          className="w-full h-full object-cover group-hover/thumb:scale-105 transition-transform duration-200"
          loading="lazy"
        />
        <span className="absolute inset-0 bg-black/25 group-hover/thumb:bg-black/15 flex items-center justify-center transition-colors">
          <span className="w-7 h-7 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow">
            <Play className="w-3.5 h-3.5 fill-white ml-0.5" aria-hidden="true" />
          </span>
        </span>
      </a>

      {/* Titolo completo e durata (+ controlli opzionali in basso a destra) */}
      <div className={compact ? 'w-full min-w-0 flex flex-col justify-center gap-0.5' : 'min-w-0 flex-1 flex flex-col justify-center gap-0.5'}>
        {extraText && (
          <span
            className={`text-mod-liste font-semibold break-words leading-tight ${
              compact ? 'text-[9px] sm:text-[10px]' : 'text-[11px]'
            }`}
          >
            {extraText}
          </span>
        )}

        {isLoadingMeta && !meta?.title ? (
          <Skeleton className={compact ? 'h-3.5 w-full rounded' : 'h-4 w-4/5 rounded'} />
        ) : (
          <p className={`font-medium text-text-main break-words ${titleClasses}`}>
            {displayTitle}
          </p>
        )}

        {(durationLabel || footerRight) && (
          <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 mt-1">
            {durationLabel ? (
              <span
                className={`inline-flex items-center gap-1 font-mono tabular-nums text-text-muted leading-none shrink-0 ${
                  compact ? 'text-[9px] sm:text-[10px]' : 'text-[11px]'
                }`}
              >
                <Clock className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} aria-hidden="true" />
                <span>{durationLabel}</span>
              </span>
            ) : (
              <span />
            )}
            {footerRight && <div className="flex items-center gap-1.5 shrink-0">{footerRight}</div>}
          </div>
        )}
      </div>
    </div>
  );
};
