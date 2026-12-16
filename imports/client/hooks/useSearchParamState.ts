import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";

// A string state mirrored into the URL query parameter `key`, for driving a
// controlled text input such as a search box.
//
// React Router applies navigations inside a transition, so an input bound
// directly to `useSearchParams()` lags a keystroke behind: React resets the DOM
// to the stale value after each change and then sets it again when the
// transition commits, which moves the caret to the end. Holding the value in
// ordinary state keeps the input in sync, while the URL catches up afterwards.
//
// Changes to the URL that didn't come from this hook (back/forward, following a
// link) replace the local value. Updates use `replace`, so typing doesn't add a
// history entry per keystroke. An empty value removes the parameter.
export default function useSearchParamState(
  key: string,
): [string, (value: string) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlValue = searchParams.get(key) ?? "";
  const [value, setValue] = useState(urlValue);

  // The last value this hook wrote to the URL. Pending navigations commit
  // together, so the URL only ever catches up to this value; any other value
  // showing up means something else changed the URL.
  const lastWrite = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (urlValue !== lastWrite.current) {
      lastWrite.current = undefined;
      setValue(urlValue);
    }
  }, [urlValue]);

  const update = useCallback(
    (next: string) => {
      setValue(next);
      lastWrite.current = next;
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev);
          if (next) {
            params.set(key, next);
          } else {
            params.delete(key);
          }
          return params;
        },
        { replace: true },
      );
    },
    [key, setSearchParams],
  );

  return [value, update];
}
