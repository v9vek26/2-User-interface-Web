const destinations = [
  ['Secret Room', 'Letters, future-us, hidden hearts and little surprises.', '/magic', '♥', '00'],
  ['Story Universe', 'See how every piece of your relationship connects.', '/universe', '∞', '01'],
  ['Memories', 'Keep the days worth returning to.', '/memories', '✦', '02'],
  ['Love Journal', 'The words in between.', '/journal', '♡', '03'],
  ['Chat', 'A private conversation just for two.', '/chat', '💬', '04'],
  ['Surprise Box', 'Little things saved for later.', '/surprises', '🎁', '05'],
  ['Important Dates', 'Days that deserve remembering.', '/important-dates', '◷', '06'],
  ['Bucket List', 'Dream it, do it, remember it.', '/bucket-list', '↗', '07'],
  ['Our Songs', 'The soundtrack of us.', '/songs', '♫', '08'],
  ['Our Places', 'Pins for places you remember.', '/places', '⌖', '09'],
  ['Our Story', 'Your chapters from then to now.', '/story', '↶', '10'],
  ['Achievements', 'Tiny milestones worth a trophy.', '/achievements', '🏆', '11'],
] as const;

export function QuickNavigation({ onNavigate }: { onNavigate: (path: string) => void }) {
  return <section>
    <div className="olv-section-heading"><div><p className="olv-eyebrow">The whole universe</p><h2 className="olv-section-title">Explore together</h2></div><p className="hidden text-xs uppercase tracking-[.18em] text-[var(--muted)] sm:block">12 little rooms · one relationship</p></div>
    <div className="olv-destination-grid mt-5">{destinations.map(([title, description, path, icon, number]) => <button className="olv-destination-card group" key={path} onClick={() => onNavigate(path)} type="button"><span className="olv-destination-number">{number}</span><span className="olv-destination-icon">{icon}</span><div className="mt-auto"><h3>{title}</h3><p>{description}</p></div><span className="olv-destination-arrow">↗</span></button>)}</div>
  </section>;
}
