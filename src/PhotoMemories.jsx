import { Snowfall } from './Snowfall.jsx';
import { useEffect, useId, useRef, useState } from 'react';

// Vite emits the files as local assets; only currently displayed photos are loaded.
const assets = Object.entries(import.meta.glob('../images/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', {
  eager: true, query: '?url', import: 'default',
})).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true })).map(([, url]) => url);

// Mix the three batches so adjacent slides are not a run of near-identical shots.
const photoDeck = [...assets];
let shuffleSeed = 20261210;
for (let i = photoDeck.length - 1; i > 0; i--) {
  shuffleSeed = (Math.imul(shuffleSeed, 1664525) + 1013904223) >>> 0;
  const j = shuffleSeed % (i + 1);
  [photoDeck[i], photoDeck[j]] = [photoDeck[j], photoDeck[i]];
}
const photoAt = (step, offset) => photoDeck[(step * 7 + offset) % photoDeck.length];

export function usePhotoMemories(active) {
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(() => !document.hidden);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const changed = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', changed);
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const motionChanged = () => setReducedMotion(media.matches);
    media.addEventListener('change', motionChanged);
    return () => {
      document.removeEventListener('visibilitychange', changed);
      media.removeEventListener('change', motionChanged);
    };
  }, []);
  const paused = reducedMotion;
  useEffect(() => {
    if (!active || paused || !visible || photoDeck.length < 2) return;
    const interval = window.setInterval(() => setStep(s => s + 1), 9500);
    return () => window.clearInterval(interval);
  }, [active, paused, visible]);
  return { mode: 'memories', paused, reducedMotion, step, count: photoDeck.length };
}

function FadingPhoto({ src, className = '', as: Tag = 'div' }) {
  const [frame, setFrame] = useState({ src, previous: null });
  const current = useRef(src);
  useEffect(() => {
    if (src === current.current) return;
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      const previous = current.current;
      current.current = src;
      setFrame({ src, previous });
    };
    image.src = src;
    return () => { cancelled = true; image.onload = null; };
  }, [src]);
  return <Tag className={'memory-photo ' + className}>
    {frame.previous && <img className="memory-photo-previous" src={frame.previous} alt="" decoding="async" draggable="false" />}
    <img key={frame.src} className="memory-photo-current" src={frame.src} alt="" decoding="async" draggable="false" />
  </Tag>;
}

export function MemoryBackdrop({ memories }) {
  if (!photoDeck.length) return null;
  const { step, paused } = memories;
  return <div className={'photo-atmosphere atmosphere-cinema atmosphere-memories' + (paused ? ' is-paused' : '')} aria-hidden="true">
    <div className="cinema-panels">{[0, 43, 107].map((offset, index) =>
      <div className={'cinema-panel panel-' + index} key={offset}><FadingPhoto src={photoAt(step, offset)} /></div>
    )}</div>
    <div className="cinema-shade" />
    <div className="cinema-perforations perforations-left" />
    <div className="cinema-perforations perforations-right" />
    <span className="film-note">THE GOOD OLD DAYS · CHEKHOV SLAY</span>
    <div className="memory-grain" />
    <Snowfall/>
  </div>;
}

export function GarlandPhoto({ step, offset, note, className, style }) {
  return <figure className={'memory-polaroid pinned-photo ' + className} style={style}>
    <div className="photo-tape" />
    <FadingPhoto src={photoAt(step, offset)} />
    <figcaption>{note}</figcaption>
  </figure>;
}

export function FestiveGarland() {
  const strandId=useId();
  const phase=[...strandId].reduce((sum,char)=>sum+char.charCodeAt(0),0)%19;
  return <div className="festive-garland" aria-hidden="true">
    <svg viewBox="0 0 1000 50" preserveAspectRatio="none"><path d="M-10 8 Q250 42 500 14 Q750 42 1010 8" /></svg>
    {Array.from({ length: 18 }, (_, i) => <span className={'festive-bulb bulb-color-' + (i % 3)} key={i} style={{ left: ((i + .5) / 18 * 100) + '%', top: (.4 + Math.sin((i + .5) / 18 * Math.PI * 2) ** 2 * .7) + 'rem', '--bulb-color-duration': (14+(i%5)*1.4)+'s', '--bulb-color-delay': (-phase-i*1.7)+'s', '--bulb-glow-duration': (3.5+(i%4)*.7)+'s', '--bulb-glow-delay': (-phase*.4-i*.65)+'s' }} />)}
  </div>;
}

export function PhotoGarland({ memories, placement }) {
  if (!memories.count) return null;
  const top = placement === 'top';
  const photos = top
    ? [{ left: 8, offset: 39, note: 'наши люди', drop: '.75rem' }]
    : [{ left: 58, offset: 212, note: 'большие воспоминания', drop: '1.25rem' }];
  return <div className={'photo-garland photo-garland-' + placement} aria-hidden="true">
    {!top && <FestiveGarland/>}
    {photos.map(photo => <GarlandPhoto key={photo.offset} step={memories.step} offset={photo.offset} note={photo.note} className={'row-photo gallery-photo gallery-photo-0'} style={{ '--photo-left': photo.left + '%', '--photo-drop': photo.drop, '--photo-angle': (top ? -3 : 3) + 'deg' }}/>) }
  </div>;
}
