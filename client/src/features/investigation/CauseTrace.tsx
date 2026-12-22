import { useRef } from 'react';
import { gsap, prefersReducedMotion, useGSAP } from '@/lib/motion';

interface Props {
  path: string;
  /** Where the line arrives: the failing service. */
  end: { x: number; y: number };
  delay: number;
}

/**
 * Lights up the route from a suspected change to the failing service. The line is drawn from the
 * change upward, because that is the direction in which the damage would have travelled.
 */
export function CauseTrace({ path, end, delay }: Props) {
  const group = useRef<SVGGElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const timeline = gsap.timeline({ delay });
      if (path) {
        timeline
          .from('.trace-line', { drawSVG: '0%', duration: 0.9, ease: 'power2.inOut' })
          .set('.trace-signal', { opacity: 1 }, '>-0.1')
          .fromTo(
            '.trace-signal',
            { drawSVG: '0% 0%' },
            {
              keyframes: [{ drawSVG: '42% 58%' }, { drawSVG: '100% 100%' }],
              duration: 1.1,
              ease: 'none',
              repeat: 2,
            },
          )
          .set('.trace-signal', { opacity: 0 });
      }
      timeline.fromTo(
        '.trace-ring',
        { attr: { r: 16 }, opacity: 0.9 },
        {
          attr: { r: 46 },
          opacity: 0,
          duration: 1.1,
          ease: 'power2.out',
          repeat: 2,
          // Otherwise the ring shows at once instead of when the line arrives.
          immediateRender: false,
        },
        path ? 0.8 : 0,
      );
    },
    { scope: group },
  );

  return (
    <g ref={group} fill="none" strokeLinecap="round">
      {path && (
        <>
          <path d={path} className="trace-line stroke-marigold" strokeWidth={5} />
          <path d={path} className="trace-signal stroke-white" strokeWidth={3} opacity={0} />
        </>
      )}
      <circle
        className="trace-ring stroke-marigold"
        cx={end.x}
        cy={end.y}
        r={16}
        strokeWidth={2.5}
        opacity={0}
      />
    </g>
  );
}
