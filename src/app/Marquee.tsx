import { useLayoutEffect, useRef, type ReactNode } from 'react';

/**
 * Text kept to one line in the width it has. When it's too long, it's cut off there and, while the pointer is over
 * its row (or the row has focus), slides across to show the rest and back, so nothing needs scrolling sideways.
 */
export function Marquee({ children, className }: { children: ReactNode; className?: string }) {
  const box = useRef<HTMLSpanElement>(null), text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const b = box.current, t = text.current;
    if (!b || !t) return;
    const fit = () => {
      const over = t.scrollWidth - b.clientWidth;
      b.classList.toggle('over', over > 2);
      // about 40 px a second, never quicker than 2 s each way
      b.style.setProperty('--mq-d', `${-Math.max(0, over + 4)}px`);
      b.style.setProperty('--mq-t', `${Math.max(2, over / 40)}s`);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(b); ro.observe(t);
    return () => ro.disconnect();
  }, [children]);
  return (
    <span ref={box} className={'marquee' + (className ? ' ' + className : '')}>
      <span ref={text} className="mq">{children}</span>
    </span>
  );
}
