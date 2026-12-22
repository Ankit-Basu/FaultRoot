import { useEffect, useRef, type RefObject } from 'react';
import { gsap, prefersReducedMotion } from '@/lib/motion';

const GLIDE = { duration: 0.7, ease: 'power3' };

interface Props {
  /** The box the tree is drawn in. */
  canvas: RefObject<HTMLElement | null>;
  /** Where the light rests: the selected suspect, measured from the ground line. */
  x: number;
  y: number;
}

/**
 * A light in the ground. It rests on the selected suspect and follows the mouse while someone looks
 * around. Only its transform changes, so moving it never makes the browser lay out or paint again.
 */
export function Lantern({ canvas, x, y }: Props) {
  const light = useRef<HTMLDivElement>(null);
  const isPlaced = useRef(false);

  useEffect(() => {
    const [glow, box] = [light.current, canvas.current];
    const ground = glow?.closest('[data-soil]');
    const scene = box?.closest('section');
    if (!glow || !box || !ground || !scene) return;

    const rest = { x: box.offsetLeft - box.scrollLeft + x, y };
    const isStill = prefersReducedMotion();
    if (isStill || !isPlaced.current) gsap.set(glow, rest);
    isPlaced.current = true;
    if (isStill) return;

    const moveX = gsap.quickTo(glow, 'x', GLIDE);
    const moveY = gsap.quickTo(glow, 'y', GLIDE);
    const moveTo = (point: { x: number; y: number }) => {
      moveX(point.x);
      moveY(point.y);
    };
    const goToRest = () => moveTo(rest);
    const follow = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const { left, top } = ground.getBoundingClientRect();
      const isUnderground = event.clientY > top;
      moveTo(isUnderground ? { x: event.clientX - left, y: event.clientY - top } : rest);
    };

    goToRest();
    scene.addEventListener('pointermove', follow);
    scene.addEventListener('pointerleave', goToRest);
    return () => {
      scene.removeEventListener('pointermove', follow);
      scene.removeEventListener('pointerleave', goToRest);
      gsap.killTweensOf(glow);
    };
  }, [canvas, x, y]);

  return <div ref={light} className="lantern absolute top-0 left-0 will-change-transform" />;
}
