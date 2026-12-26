import type {
  EngagementRollupType,
  EngagementSignalType,
} from "../lib/models/EngagementRollups";
import { EngagementSignal } from "../lib/models/EngagementRollups";
import type { AttentionStateType } from "./models/AttentionStates";

type Session = Pick<
  AttentionStateType,
  "tab" | "puzzle" | "arrivedAt" | "windowFocused" | "iframeFocused"
>;

export interface EngagementStatus {
  working: boolean;
  focus: boolean;
}

const MINUTE = 60 * 1000;

// Note that these windows are all guesses, until we can tune them against data
// from a real hunt

// How long a user counts as working on an open puzzle after each type of
// engagement
const WORKING_WINDOWS_MS: Record<EngagementSignalType, number> = {
  chat: 5 * MINUTE,
  guess: 5 * MINUTE,
  docEdit: 10 * MINUTE,
  call: 5 * MINUTE,
};

// How long a focused tab counts as the user's focus after they last switched to
// it, navigated, or clicked in or out of the sheet
const FOCUSED_WINDOW_MS = 10 * MINUTE;
// The same, but while they're in the sheet. This is longer because we can't
// always tell if they're typing in there.
const FOCUSED_IN_SHEET_WINDOW_MS = 20 * MINUTE;
// After the user switches away from Jolly Roger, how long the last tab they
// were in still counts as their focus. This can't be longer than the focused
// windows, or focus would go back to the previous tab when the current one
// expires.
const LEFT_WINDOW_MS = 10 * MINUTE;

// The longest any engagement signal counts toward Working
export const MAX_ENGAGEMENT_WINDOW_MS = Math.max(
  ...Object.values(WORKING_WINDOWS_MS),
);

function lastChange(session: Session): number {
  return Math.max(
    session.arrivedAt.getTime(),
    session.windowFocused?.changedAt.getTime() ?? 0,
    session.iframeFocused?.changedAt.getTime() ?? 0,
  );
}

// A tab can have two open sessions for a while after it reconnects
function newestSessionPerTab(sessions: Session[]): Session[] {
  const newest = new Map<string, Session>();
  for (const session of sessions) {
    const existing = newest.get(session.tab);
    if (!existing || lastChange(session) > lastChange(existing)) {
      newest.set(session.tab, session);
    }
  }
  return [...newest.values()];
}

function newest(sessions: Session[]): Session | undefined {
  return sessions.toSorted((a, b) => lastChange(b) - lastChange(a)).at(0);
}

function findFocus(sessions: Session[], now: number): string | undefined {
  const focused = sessions.filter((session) => {
    const window = session.iframeFocused?.value
      ? FOCUSED_IN_SHEET_WINDOW_MS
      : FOCUSED_WINDOW_MS;
    return session.windowFocused?.value && now - lastChange(session) <= window;
  });

  // Tabs that had focus on their current page and then lost it
  const left = sessions.filter(({ arrivedAt, windowFocused }) => {
    if (!windowFocused || windowFocused.value) {
      return false;
    }
    const windowChangedAt = windowFocused.changedAt.getTime();
    return (
      windowChangedAt > arrivedAt.getTime() &&
      now - windowChangedAt <= LEFT_WINDOW_MS
    );
  });

  return (newest(focused) ?? newest(left))?.puzzle;
}

function recentlyEngaged(
  last: EngagementRollupType["last"],
  now: number,
): boolean {
  return EngagementSignal.options.some((signal) => {
    const at = last[signal];
    return at && now - at.getTime() <= WORKING_WINDOWS_MS[signal];
  });
}

// One user's status on each puzzle they have open
export default function interpretEngagement({
  sessions,
  rollups,
  now,
}: {
  sessions: Session[];
  rollups: Pick<EngagementRollupType, "puzzle" | "last">[];
  now: Date;
}): Map<string, EngagementStatus> {
  const time = now.getTime();
  const tabs = newestSessionPerTab(sessions);
  const focus = findFocus(tabs, time);
  const working = new Set(
    rollups
      .filter(({ last }) => recentlyEngaged(last, time))
      .map(({ puzzle }) => puzzle),
  );

  const statuses = new Map<string, EngagementStatus>();
  for (const { puzzle } of tabs) {
    if (puzzle) {
      statuses.set(puzzle, {
        working: working.has(puzzle),
        focus: puzzle === focus,
      });
    }
  }
  return statuses;
}
