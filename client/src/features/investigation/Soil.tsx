import { useRef, type ReactNode } from 'react';
import { gsap, prefersReducedMotion, useGSAP } from '@/lib/motion';

const LAYERS = [
  { background: 'bg-soil-2', fill: 'fill-soil-2' },
  { background: 'bg-soil-3', fill: 'fill-soil-3' },
  { background: 'bg-soil-4', fill: 'fill-soil-4' },
];
const EDGES = [
  'M0 24V13C160 3 300 21 480 14S790 2 960 11s170 12 240 6v7z',
  'M0 24V9c130 10 270 9 430 4s300-12 450-3 230 14 320 3v11z',
  'M0 24V15C190 24 330 4 520 7s280 15 420 10 190-13 260-9v16z',
];

interface Props {
  groundY: number;
  levelGap: number;
  /** How many steps down the roots go. */
  levels: number;
  children?: ReactNode;
}

/** The ground below the failing service, a shade darker for each step away from it. */
export function Soil({ groundY, levelGap, levels, children }: Props) {
  const groundLine = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    if (prefersReducedMotion()) return;
    gsap.from(groundLine.current, { scaleX: 0, duration: 0.9, ease: 'power3.inOut' });
  });

  return (
    <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10" style={{ top: groundY }}>
      <div data-soil className="absolute inset-0 overflow-hidden bg-soil-1">
        {LAYERS.map(({ background, fill }, i) => (
          <div
            key={fill}
            className={`absolute inset-x-0 bottom-0 ${background}`}
            style={{ top: levelGap * (i + 1.42) }}
          >
            <svg
              viewBox="0 0 1200 24"
              preserveAspectRatio="none"
              className={`absolute inset-x-0 bottom-full h-5 w-full translate-y-px ${fill}`}
            >
              <path d={EDGES[i]} />
            </svg>
          </div>
        ))}
        <BuriedThings />
        {children}
        <svg
          viewBox="0 0 1200 24"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 h-6 w-full translate-y-px fill-background"
        >
          <path d={EDGES[2]} />
        </svg>
      </div>
      <div ref={groundLine} className="absolute inset-x-0 -top-px h-[3px] bg-leaf" />
      {Array.from({ length: levels }, (_, i) => (
        <p
          key={i}
          className="absolute left-6 hidden -translate-y-1/2 text-sm text-soil-muted/80 2xl:block"
          style={{ top: levelGap * (i + 1) }}
        >
          {i === 0 ? '1 step away' : `${i + 1} steps away`}
        </p>
      ))}
    </div>
  );
}

/** Stones and old roots. They give the lantern something to light and the glass something to blur. */
function BuriedThings() {
  return (
    <svg
      viewBox="0 0 1600 520"
      preserveAspectRatio="xMidYMin slice"
      className="absolute inset-0 size-full"
    >
      <g className="fill-soil-foreground" opacity={0.04}>
        <path d="M120 84c14-12 38-10 44 4s-12 24-28 22-26-16-16-26z" />
        <path d="M402 158c8-8 24-6 27 4s-9 15-19 13-15-10-8-17z" />
        <path d="M1088 66c18-14 50-10 56 8s-18 30-38 26-32-22-18-34z" />
        <path d="M1372 196c12-10 34-8 38 5s-11 22-26 19-22-15-12-24z" />
        <path d="M836 262c10-8 28-7 32 4s-9 18-21 16-19-13-11-20z" />
        <path d="M208 300c20-15 54-11 60 9s-20 32-42 28-34-24-18-37z" />
        <path d="M1192 342c14-12 40-9 45 6s-14 25-31 22-26-18-14-28z" />
        <path d="M604 408c12-10 33-8 37 5s-12 20-26 18-20-15-11-23z" />
        <path d="M1500 398c17-13 46-9 51 8s-17 28-35 24-29-21-16-32z" />
        <path d="M52 452c10-8 28-6 31 4s-10 17-22 15-17-12-9-19z" />
      </g>
      <g className="stroke-root" fill="none" strokeLinecap="round" opacity={0.09}>
        <path d="M1600 40c-120 30-160 110-290 120s-170 80-250 170" strokeWidth={13} />
        <path d="M1310 160c40 60 30 130 90 200" strokeWidth={8} />
        <path d="M1140 246c-60-10-110 20-150 70" strokeWidth={6} />
        <path d="M0 210c90 10 120 80 210 100s90 90 150 130" strokeWidth={10} />
        <path d="M210 310c60-20 110 0 150 40" strokeWidth={6} />
      </g>
    </svg>
  );
}
