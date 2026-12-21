import { Meteor } from "meteor/meteor";
import { useTracker } from "meteor/react-meteor-data";
import type { ReactNode } from "react";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { useMatch } from "react-router";
import Flags from "../../Flags";
import useAttentionReport from "../hooks/useAttentionReport";

const SetIframeFocusedContext = createContext<(focused: boolean) => void>(
  () => {
    /* noop */
  },
);

export const useIframeAttention = (focused: boolean) => {
  const setIframeFocused = useContext(SetIframeFocusedContext);
  useEffect(() => {
    setIframeFocused(focused);
  }, [setIframeFocused, focused]);
  // Clearing on unmount has to render before any pending report goes out (an
  // update from a layout cleanup renders in the same task as the unmount)
  useLayoutEffect(() => () => setIframeFocused(false), [setIframeFocused]);
};

const subscribeVisibility = (onChange: () => void) => {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
};
const getTabVisible = () => document.visibilityState === "visible";

export const subscribeWindowFocus = (onChange: () => void) => {
  window.addEventListener("focus", onChange);
  window.addEventListener("blur", onChange);
  // The top-level window gets no event when the browser goes to the background
  // while focus is inside a cross-origin iframe
  const interval = setInterval(onChange, 1000);
  return () => {
    window.removeEventListener("focus", onChange);
    window.removeEventListener("blur", onChange);
    clearInterval(interval);
  };
};
const getWindowFocused = () => document.hasFocus();

const AttentionReporter = ({ children }: { children: ReactNode }) => {
  const connected = useTracker(() => Meteor.status().connected, []);
  const reportingDisabled = useTracker(
    () => Flags.active("disable.attention_reporting"),
    [],
  );

  const huntMatch = useMatch("/hunts/:huntId/*");
  const routeHuntId = huntMatch?.params.huntId;
  // We don't report a hunt if the user isn't a member. That way, if they
  // subsequently become a member, the reactive dependencies change and we
  // re-report. The server checks membership too, but can't reactively update.
  // We pair that check with fetching the user ID we report as (just so that
  // we don't report until we know we have a local copy of the user object).
  const { userId, huntId } = useTracker(() => {
    const user = Meteor.user();
    return {
      userId: user?._id,
      huntId:
        routeHuntId && user?.hunts?.includes(routeHuntId)
          ? routeHuntId
          : undefined,
    };
  }, [routeHuntId]);

  const puzzleMatch = useMatch("/hunts/:huntId/puzzles/:puzzleId");
  const puzzleId = puzzleMatch?.params.puzzleId;

  const ready = connected && !!userId && !reportingDisabled;

  const tabVisible = useSyncExternalStore(subscribeVisibility, getTabVisible);
  const windowFocused = useSyncExternalStore(
    subscribeWindowFocus,
    getWindowFocused,
  );
  const [iframeFocused, setIframeFocused] = useState(false);
  useAttentionReport(
    {
      user: userId,
      hunt: huntId,
      puzzle: puzzleId,
      tabVisible,
      windowFocused,
      iframeFocused,
    },
    ready,
  );

  return (
    <SetIframeFocusedContext value={setIframeFocused}>
      {children}
    </SetIframeFocusedContext>
  );
};

export default AttentionReporter;
