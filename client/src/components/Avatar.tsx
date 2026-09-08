import { mediaIdFromReference } from '../lib/api';
import { SecureImage } from './SecureMedia';

export function Avatar({ name, photoUrl, token }: { name: string; photoUrl?: string | null; token?: string }) {
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  const fallback = <span aria-label={`${name}'s profile`} className="olv-avatar grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-sm font-bold text-[var(--accent)] ring-2 ring-[var(--panel)]">{initial}</span>;
  if (!photoUrl) return fallback;
  if (mediaIdFromReference(photoUrl)) {
    if (!token) return fallback;
    return <SecureImage token={token} source={photoUrl} alt={`${name}'s profile`} className="olv-avatar h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-[var(--panel)]" fallback={fallback}/>;
  }
  return <img alt={`${name}'s profile`} className="olv-avatar h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-[var(--panel)]" src={photoUrl}/>;
}
