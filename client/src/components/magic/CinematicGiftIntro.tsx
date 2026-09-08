import { useEffect, useMemo, useState } from 'react';
import type { FeatureItem } from '../../lib/api';
import { SecureAudio, SecureImage } from '../SecureMedia';

type IntroPayload = {
  kicker?: string;
  headline?: string;
  lines?: string[];
  finalButton?: string;
  signature?: string;
  songUrl?: string;
  voiceNote?: string | null;
  photos?: string[];
};

function safeExternalUrl(value: string | undefined): string | null {
  if (!value?.trim() || !/^https?:\/\//i.test(value.trim())) return null;
  return value.trim();
}

export function CinematicGiftIntro({ token, item, recipientName, onComplete, preview = false }: {
  token: string;
  item: FeatureItem;
  recipientName: string;
  onComplete: () => void;
  preview?: boolean;
}) {
  const payload = (item.payload ?? {}) as IntroPayload;
  const lines = useMemo(() => (Array.isArray(payload.lines) && payload.lines.length ? payload.lines : [
    `Hey ${recipientName}.`,
    'I didn’t want to give you just another gift.',
    'So I built a tiny place where our days, songs, plans and stupid little jokes can stay.',
    'This is ours. No audience. No algorithm. Just us.',
  ]).slice(0, 8), [payload.lines, recipientName]);
  const photos = Array.isArray(payload.photos) ? payload.photos.slice(0, 6) : [];
  const songUrl = safeExternalUrl(payload.songUrl);
  const [stage, setStage] = useState(0);
  const finalStage = lines.length + 1;

  useEffect(() => {
    if (stage >= finalStage) return;
    const timer = window.setTimeout(() => setStage((value) => Math.min(finalStage, value + 1)), stage === 0 ? 1900 : 2600);
    return () => window.clearTimeout(timer);
  }, [stage, finalStage]);

  return <div className="olv-gift-intro" role="dialog" aria-modal="true" aria-label="A gift for you">
    <div className="olv-gift-aurora" aria-hidden="true"><i/><i/><i/></div>
    <div className="olv-gift-stars" aria-hidden="true">{Array.from({ length: 18 }, (_, index) => <i key={index}/>)}</div>
    {photos.map((photo, index) => <div className={`olv-gift-photo olv-gift-photo-${index + 1}`} key={`${photo}-${index}`} aria-hidden="true"><SecureImage token={token} source={photo} alt=""/></div>)}

    <div className="olv-gift-intro-center">
      <div className={`olv-gift-mark ${stage >= 0 ? 'is-visible' : ''}`}><span>ANVIVV</span><b>♥</b></div>
      {stage === 0 && <p className="olv-gift-kicker">{payload.kicker || `FOR ${recipientName.toUpperCase()}`}</p>}
      {stage > 0 && stage <= lines.length && <div className="olv-gift-line-wrap" key={stage}><p className="olv-gift-line">{lines[stage - 1]}</p><button type="button" className="olv-gift-skip" onClick={() => setStage(finalStage)}>skip to the surprise →</button></div>}
      {stage >= finalStage && <div className="olv-gift-final">
        <p className="olv-gift-kicker">{payload.kicker || `FOR ${recipientName.toUpperCase()}`}</p>
        <h1>{payload.headline || 'Our Little World'}</h1>
        <p>{payload.signature || 'made with an unreasonable amount of love, tiny details, and you in mind.'}</p>
        {payload.voiceNote && <div className="olv-gift-voice"><span>◉ a message from me</span><SecureAudio token={token} source={payload.voiceNote} controls preload="metadata"/></div>}
        <div className="olv-gift-final-actions">
          {songUrl && <a href={songUrl} target="_blank" rel="noreferrer" className="olv-gift-secondary">♫ play our song</a>}
          <button type="button" className="olv-gift-enter" onClick={onComplete}>{payload.finalButton || 'Enter our little world ♥'}</button>
        </div>
        {preview && <small>Preview mode · this won’t mark the opening as seen.</small>}
      </div>}
    </div>
    <div className="olv-gift-progress" aria-hidden="true">{Array.from({ length: finalStage + 1 }, (_, index) => <i key={index} className={index <= stage ? 'is-active' : ''}/>)}</div>
  </div>;
}
