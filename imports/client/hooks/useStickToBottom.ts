import { useCallback, useLayoutEffect, useRef } from "react";

const PINNED_THRESHOLD_PX = 10;

// Keeps a scroll container pinned to the bottom whenever it or its content
// changes size, until the user scrolls away from the bottom.
function useStickToBottom() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef(true);
  const lastScrollTopRef = useRef(0);
  const isPinned = useCallback(() => pinnedRef.current, []);

  // While we're at the bottom, the browser's scroll anchoring can move us up
  // when content changes, and that would look like the user scrolling up
  const setPinned = useCallback((pinned: boolean) => {
    pinnedRef.current = pinned;
    if (scrollRef.current) {
      scrollRef.current.style.overflowAnchor = pinned ? "none" : "";
    }
  }, []);

  const scrollToBottom = useCallback(() => {
    const scroller = scrollRef.current;
    if (!scroller) {
      return;
    }
    setPinned(true);
    scroller.scrollTop = scroller.scrollHeight;
  }, [setPinned]);

  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    const content = contentRef.current;
    if (!scroller || !content) {
      return undefined;
    }

    scrollToBottom();

    const isAtBottom = () =>
      scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <=
      PINNED_THRESHOLD_PX;

    const onScroll = () => {
      if (isAtBottom()) {
        setPinned(true);
      } else if (scroller.scrollTop < lastScrollTopRef.current) {
        // Content can grow between our own scroll and its event, so only an
        // upward scroll means the user left the bottom.
        setPinned(false);
      }
      lastScrollTopRef.current = scroller.scrollTop;
    };
    const observer = new ResizeObserver(() => {
      // A resize can bring the bottom into view without firing a scroll event
      if (pinnedRef.current || isAtBottom()) {
        setPinned(true);
        scroller.scrollTop = scroller.scrollHeight;
      }
    });

    scroller.addEventListener("scroll", onScroll, { passive: true });
    observer.observe(scroller);
    observer.observe(content);
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, [scrollToBottom, setPinned]);

  return { scrollRef, contentRef, scrollToBottom, isPinned };
}

export default useStickToBottom;
