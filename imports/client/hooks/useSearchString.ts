import { startTransition, useCallback, useOptimistic, useRef } from "react";
import { useSearchParams } from "react-router";

export default function useSearchString() {
  const [searchParams, setSearchParams] = useSearchParams();
  // after each change event, React resets a controlled input to its `value`
  // prop. The router updates its state in a transition, which won't be applied
  // by then, so use the new value until the transition finishes
  const [searchString, setOptimisticSearchString] = useOptimistic(
    searchParams.get("q") ?? "",
  );

  const lastChangeRef = useRef(0);
  const setSearchString = useCallback(
    (val: string) => {
      const now = Date.now();
      const stillTyping = now - lastChangeRef.current < 1000;
      lastChangeRef.current = now;

      startTransition(() => {
        setOptimisticSearchString(val);
        setSearchParams(
          (params) => {
            if (val) {
              params.set("q", val);
            } else {
              params.delete("q");
            }
            return params;
          },
          { replace: stillTyping },
        );
      });
    },
    [setOptimisticSearchString, setSearchParams],
  );

  return [searchString, setSearchString] as const;
}
