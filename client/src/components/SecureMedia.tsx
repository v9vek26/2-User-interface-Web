import { useEffect, useState, type ReactNode, type ImgHTMLAttributes, type AudioHTMLAttributes, type VideoHTMLAttributes } from 'react';
import { getMediaBlob, mediaIdFromReference } from '../lib/api';

export function useSecureMediaSource(token: string, source: string | null | undefined): { src: string | null; loading: boolean; failed: boolean } {
  const [src, setSrc] = useState<string | null>(() => source && !mediaIdFromReference(source) ? source : null);
  const [loading, setLoading] = useState(Boolean(source && mediaIdFromReference(source)));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    const id = mediaIdFromReference(source);
    setFailed(false);

    if (!source) {
      setSrc(null);
      setLoading(false);
      return () => undefined;
    }
    if (!id) {
      setSrc(source);
      setLoading(false);
      return () => undefined;
    }

    setLoading(true);
    setSrc(null);
    void getMediaBlob(token, id)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => active && setFailed(true))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [token, source]);

  return { src, loading, failed };
}

export function SecureImage({ token, source, fallback, ...props }: { token: string; source: string | null | undefined; fallback?: ReactNode } & Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'>) {
  const media = useSecureMediaSource(token, source);
  if (media.loading) return <div className={`${props.className ?? ''} animate-pulse bg-black/5`} aria-label="Loading private image"/>;
  if (!media.src || media.failed) return <>{fallback ?? null}</>;
  return <img {...props} src={media.src}/>;
}

export function SecureVideo({ token, source, ...props }: { token: string; source: string | null | undefined } & Omit<VideoHTMLAttributes<HTMLVideoElement>, 'src'>) {
  const media = useSecureMediaSource(token, source);
  if (media.loading) return <div className={`${props.className ?? ''} grid min-h-40 place-items-center bg-black text-xs text-white/60`}>Loading private video…</div>;
  if (!media.src || media.failed) return <div className={`${props.className ?? ''} grid min-h-40 place-items-center bg-black text-xs text-white/60`}>Video unavailable</div>;
  return <video {...props} src={media.src}/>;
}

export function SecureAudio({ token, source, ...props }: { token: string; source: string | null | undefined } & Omit<AudioHTMLAttributes<HTMLAudioElement>, 'src'>) {
  const media = useSecureMediaSource(token, source);
  if (media.loading) return <span className="text-xs text-[var(--muted)]">Loading voice note…</span>;
  if (!media.src || media.failed) return <span className="text-xs text-[var(--muted)]">Voice note unavailable</span>;
  return <audio {...props} src={media.src}/>;
}
