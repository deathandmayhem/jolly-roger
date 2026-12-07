import { useCallback, useLayoutEffect, useRef } from "react";

const PINNED_THRESHOLD_PX = 10;

// Keeps a scroll container pinned to the bottom whenever it or its content
// changes size, until the user scrolls away from the bottom.
function useStickToBottom() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef(true);
  const lastScrollTopRef = useRef(0);

  const scrollToBottom = useCallback(() => {
    const scroller = scrollRef.current;
    if (!scroller) {
      return;
    }
    pinnedRef.current = true;
    scroller.scrollTop = scroller.scrollHeight;
  }, []);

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
        pinnedRef.current = true;
      } else if (scroller.scrollTop < lastScrollTopRef.current) {
        // Content can grow between our own scroll and its event, so only an
        // upward scroll means the user left the bottom.
        pinnedRef.current = false;
      }
      lastScrollTopRef.current = scroller.scrollTop;
    };
    const observer = new ResizeObserver(() => {
      // A resize can bring the bottom into view without firing a scroll event
      if (pinnedRef.current || isAtBottom()) {
        pinnedRef.current = true;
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
  }, [scrollToBottom]);

  return { scrollRef, contentRef, scrollToBottom };
}

export default useStickToBottom;
