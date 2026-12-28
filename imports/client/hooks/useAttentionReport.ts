import { useEffect, useRef } from "react";
import reportAttention from "../../methods/reportAttention";
import tabId from "../tabId";

export const REPORT_INTERVAL_MS = 1000;

export interface AttentionClientState {
  user?: string;
  hunt?: string;
  puzzle?: string;
  tabVisible: boolean;
  windowFocused: boolean;
  iframeFocused: boolean;
}

const sameState = (a: AttentionClientState, b: AttentionClientState) =>
  (Object.keys(a) as (keyof AttentionClientState)[]).every(
    (key) => a[key] === b[key],
  );

export default function useAttentionReport(
  state: AttentionClientState,
  ready: boolean,
): void {
  const { user, hunt, puzzle, tabVisible, windowFocused, iframeFocused } =
    state;

  const changedAt = useRef({
    context: 0,
    tabVisible: 0,
    windowFocused: 0,
    iframeFocused: 0,
  });
  useEffect(() => {
    changedAt.current.tabVisible = Date.now();
  }, [tabVisible]);
  useEffect(() => {
    changedAt.current.windowFocused = Date.now();
  }, [windowFocused]);
  useEffect(() => {
    changedAt.current.iframeFocused = Date.now();
  }, [iframeFocused]);
  // Effects run in order, so we keep this one last. That way, a signal with a
  // later time than the context must have changed since the tab arrived.
  useEffect(() => {
    changedAt.current.context = Date.now();
  }, [hunt, puzzle]);

  const reported = useRef<AttentionClientState | undefined>(undefined);
  // When the last report went out. We send at most one report per
  // REPORT_INTERVAL_MS, so if the state changes less than that after the last
  // report, we wait out the rest of the interval and then send the latest state.
  const sentAt = useRef(-REPORT_INTERVAL_MS);
  useEffect(() => {
    if (!ready) {
      // Reporting may resume on a connection the server has no session for, so
      // the next report has to go out even if nothing changed
      reported.current = undefined;
      return undefined;
    }
    const current = {
      user,
      hunt,
      puzzle,
      tabVisible,
      windowFocused,
      iframeFocused,
    };
    const timeout = setTimeout(
      () => {
        if (reported.current && sameState(reported.current, current)) {
          return;
        }
        reported.current = current;
        sentAt.current = performance.now();
        const now = Date.now();
        const at = changedAt.current;
        const age = (time: number) => Math.max(0, now - time);
        reportAttention.call({
          tab: tabId,
          context: { huntId: hunt, puzzleId: puzzle, age: age(at.context) },
          signals: {
            tabVisible: { value: tabVisible, age: age(at.tabVisible) },
            windowFocused: { value: windowFocused, age: age(at.windowFocused) },
            iframeFocused: { value: iframeFocused, age: age(at.iframeFocused) },
          },
        });
      },
      sentAt.current + REPORT_INTERVAL_MS - performance.now(),
    );
    return () => clearTimeout(timeout);
  }, [ready, user, hunt, puzzle, tabVisible, windowFocused, iframeFocused]);
}
