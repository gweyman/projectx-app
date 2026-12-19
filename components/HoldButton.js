'use client';

import { useRef, useState, useEffect } from 'react';

// Hold to confirm: the action runs only after the button has been held for `ms`.
// Letting go early cancels. Works with a finger, a mouse, or the keyboard (hold Space or Enter).
export default function HoldButton({ children, onConfirm, disabled = false, ms = 1200, style = {}, holdingLabel = 'Keep holding…' }) {
  const [progress, setProgress] = useState(0);
  const raf = useRef(null);
  const start = useRef(null);
  const done = useRef(false);

  function stop() {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = null;
    start.current = null;
    done.current = false;
    setProgress(0);
  }

  function tick(now) {
    if (start.current == null) return;
    const p = Math.min(1, (now - start.current) / ms);
    setProgress(p);
    if (p >= 1) {
      if (!done.current) {
        done.current = true;
        raf.current = null;
        start.current = null;
        setProgress(0);
        onConfirm?.();
      }
      return;
    }
    raf.current = requestAnimationFrame(tick);
  }

  function begin() {
    if (disabled || start.current != null) return;
    done.current = false;
    start.current = performance.now();
    raf.current = requestAnimationFrame(tick);
  }

  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);

  const holding = progress > 0;
  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={begin}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); begin(); } }}
      onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') stop(); }}
      onBlur={stop}
      onContextMenu={(e) => e.preventDefault()}
      style={{ ...style, position: 'relative', overflow: 'hidden', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
    >
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${progress * 100}%`, background: 'rgba(214,40,57,0.55)', pointerEvents: 'none' }} />
      <span style={{ position: 'relative' }}>{holding ? holdingLabel : children}</span>
    </button>
  );
}
