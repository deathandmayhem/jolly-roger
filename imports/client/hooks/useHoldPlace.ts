import type { RefObject } from "react";
import { useLayoutEffect, useRef } from "react";

// Keeps what you're reading in place when rows are added at the top of a
// scrolling list. `contentRef` is the element directly around the rows.
//
// Browsers do this themselves, but not when scrolled all the way to the top, and
// Safari only does as of version 27.
function useHoldPlace(
  scrollRef: RefObject<HTMLElement | null>,
  contentRef: RefObject<HTMLElement | null>,
) {
  const firstRowRef = useRef<Element>(null);

  // no dependency list, because the rows can change when the messages don't (e.g.
  // they first render once display names finish loading)
  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    const content = contentRef.current;
    if (!scroller || !content) {
      return;
    }

    const oldFirstRow = firstRowRef.current;
    firstRowRef.current = content.firstElementChild;

    const browserHoldsPlace =
      scroller.scrollTop > 0 && CSS.supports("overflow-anchor", "auto");
    // If the old first row is gone (e.g. because the search changed), we can't
    // tell how far anything moved.
    if (oldFirstRow?.isConnected && !browserHoldsPlace) {
      const heightAddedAbove =
        oldFirstRow.getBoundingClientRect().top -
        content.getBoundingClientRect().top;
      scroller.scrollTop += heightAddedAbove;
    }
  });
}

export default useHoldPlace;
