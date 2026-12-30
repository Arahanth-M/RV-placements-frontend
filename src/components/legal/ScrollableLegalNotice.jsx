import { useCallback, useEffect, useRef, useState } from "react";

function isAtEnd(el) {
  if (!el || el.clientHeight <= 0) return false;
  const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
  return el.scrollHeight <= el.clientHeight + 8 || remaining <= 12;
}

/**
 * Scroll box for a full legal notice. Calls onReachedEnd once the user
 * reaches the bottom (or immediately if the document already fits).
 * After the first full scroll, the panel stays at the current position.
 */
export default function ScrollableLegalNotice({
  id,
  labelledBy,
  children,
  reachedEnd,
  onReachedEnd,
  resetKey,
  active = true,
}) {
  const scrollerRef = useRef(null);
  const onReachedEndRef = useRef(onReachedEnd);
  const [showHint, setShowHint] = useState(!reachedEnd);

  onReachedEndRef.current = onReachedEnd;

  const checkEnd = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    if (isAtEnd(el)) {
      onReachedEndRef.current?.();
      setShowHint(false);
    } else {
      setShowHint(true);
    }
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;
    // Only jump to the top when this notice is first shown or the document resets.
    el.scrollTop = 0;
    setShowHint(!reachedEnd);
    checkEnd();

    const onScroll = () => checkEnd();
    el.addEventListener("scroll", onScroll, { passive: true });

    let observer;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => checkEnd());
      observer.observe(el);
      if (el.firstElementChild) observer.observe(el.firstElementChild);
    }

    const onWin = () => checkEnd();
    window.addEventListener("resize", onWin);
    window.addEventListener("orientationchange", onWin);

    const t = window.setTimeout(checkEnd, 50);

    return () => {
      el.removeEventListener("scroll", onScroll);
      observer?.disconnect();
      window.removeEventListener("resize", onWin);
      window.removeEventListener("orientationchange", onWin);
      window.clearTimeout(t);
    };
    // resetKey is the only signal that should rewind the notice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, checkEnd]);

  useEffect(() => {
    if (reachedEnd) setShowHint(false);
  }, [reachedEnd]);

  useEffect(() => {
    if (!active) return undefined;
    const t = window.setTimeout(checkEnd, 0);
    return () => window.clearTimeout(t);
  }, [active, checkEnd]);

  return (
    <div className="relative">
      <div
        ref={scrollerRef}
        id={id}
        role="region"
        aria-labelledby={labelledBy}
        tabIndex={0}
        className="max-h-[min(38dvh,16.5rem)] overflow-y-auto overscroll-contain rounded-xl border border-theme bg-theme-input/30 px-3 py-3 text-xs leading-relaxed text-theme-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-theme-accent sm:max-h-[min(46vh,22rem)] sm:px-4 sm:py-4 sm:text-sm [&_h2]:mb-1.5 [&_h2]:text-sm [&_h2]:font-semibold [&_h2]:text-theme-primary sm:[&_h2]:text-base [&_section]:mb-4 last:[&_section]:mb-0"
      >
        <div className="space-y-4">{children}</div>
      </div>
      {showHint && !reachedEnd ? (
        <p className="pointer-events-none absolute inset-x-0 bottom-0 rounded-b-xl bg-gradient-to-t from-theme-card via-theme-card/90 to-transparent px-3 pb-2 pt-8 text-center text-[11px] font-medium text-theme-accent sm:text-xs">
          Scroll to the bottom to continue
        </p>
      ) : null}
    </div>
  );
}
