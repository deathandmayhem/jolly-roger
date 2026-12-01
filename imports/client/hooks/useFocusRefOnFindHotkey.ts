import type { RefObject } from "react";
import { useCallback, useEffect } from "react";

function useFocusRefOnFindHotkey(nodeRef: RefObject<HTMLInputElement | null>) {
  const maybeStealCtrlF = useCallback(
    (e: KeyboardEvent) => {
      const isMac = navigator.userAgent.includes("Mac");
      if (e.key === "f" && (isMac ? e.metaKey : e.ctrlKey)) {
        const node = nodeRef.current;
        // A second press lets the browser's own find through
        if (!node || document.activeElement === node) {
          return;
        }
        e.preventDefault();
        node.focus();
        node.select();
      }
    },
    [nodeRef],
  );
  useEffect(() => {
    window.addEventListener("keydown", maybeStealCtrlF);
    return () => {
      window.removeEventListener("keydown", maybeStealCtrlF);
    };
  }, [maybeStealCtrlF]);
}

export default useFocusRefOnFindHotkey;
