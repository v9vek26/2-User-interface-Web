import { useEffect, useState } from 'react';
import { formatRelationshipDate, getRelationshipDuration } from '../../lib/date';

export function RelationshipCard({ startDate }: { startDate: string | null }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 60_000); return () => window.clearInterval(timer); }, []);
  const duration = startDate ? getRelationshipDuration(startDate, now) : null;

  return <section className="olv-relationship-card relative overflow-hidden p-6 sm:p-8">
    <span className="olv-relationship-watermark" aria-hidden="true">♥</span>
    <span className="olv-relationship-line" aria-hidden="true" />
    <div className="relative z-10 flex h-full flex-col">
      <div className="flex items-center justify-between gap-4"><div><p className="text-[10px] font-black uppercase tracking-[.24em] text-[var(--accent)]">Our time</p><p className="mt-1 text-xs text-[var(--muted)]">live relationship counter</p></div><span className="olv-mini-icon">♥</span></div>
      {startDate && duration ? <>
        <div className="mt-9"><p className="text-xs font-semibold text-[var(--muted)]">Together since</p><h2 className="olv-serif mt-1 text-3xl sm:text-4xl">{formatRelationshipDate(startDate)}</h2></div>
        <div className="mt-8 grid grid-cols-3 gap-2">
          {[[duration.years, 'Years'], [duration.months, 'Months'], [duration.days, 'Days']].map(([value, label]) => <div className="olv-duration-cell" key={String(label)}><p>{value}</p><span>{label}</span></div>)}
        </div>
        <div className="mt-auto pt-8"><div className="olv-days-total"><strong>{duration.totalDays.toLocaleString()}</strong><span>days of shared time</span></div><p className="mt-4 text-xs leading-5 text-[var(--muted)]">Still counting. Still collecting. Still yours.</p></div>
      </> : <>
        <div className="my-auto py-10"><p className="text-5xl">♡</p><h2 className="olv-serif mt-4 text-3xl">Your story is ready to begin.</h2><p className="mt-4 max-w-md text-sm leading-7 text-[var(--muted)]">Add your relationship date in Settings and this card becomes your live timeline.</p></div>
      </>}
    </div>
  </section>;
}
