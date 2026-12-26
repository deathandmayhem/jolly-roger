import { Random } from "meteor/random";
import { assert } from "chai";
import interpretEngagement from "../../../../imports/server/interpretEngagement";

type Input = Parameters<typeof interpretEngagement>[0];
type Session = Input["sessions"][number];

const now = new Date(2026, 0, 16, 12);
const minutesAgo = (n: number) => new Date(now.getTime() - n * 60 * 1000);

const on = (changedAt: Date) => ({ value: true, changedAt });
const off = (changedAt: Date) => ({ value: false, changedAt });

function session(
  arrivedAt: Date,
  fields: Partial<Omit<Session, "arrivedAt">> = {},
): Session {
  return {
    tab: Random.id(),
    arrivedAt,
    windowFocused: off(arrivedAt),
    iframeFocused: off(arrivedAt),
    ...fields,
  };
}

function interpret(input: Partial<Input>) {
  return Object.fromEntries(
    interpretEngagement({
      sessions: [],
      rollups: [],
      now,
      ...input,
    }),
  );
}

const OPEN = { working: false, focus: false };
const WORKING = { working: true, focus: false };
const FOCUS = { working: false, focus: true };

describe("interpretEngagement", function () {
  it("keeps focus on the puzzle left most recently", function () {
    const sessions = [
      session(minutesAgo(9), {
        puzzle: "A",
        windowFocused: off(minutesAgo(1)),
      }),
      session(minutesAgo(5), {
        puzzle: "B",
        windowFocused: off(minutesAgo(4)),
      }),
    ];
    assert.deepEqual(interpret({ sessions }), { A: FOCUS, B: OPEN });
  });

  it("ignores tabs opened in the background", function () {
    const sessions = [
      session(minutesAgo(15), { windowFocused: on(minutesAgo(15)) }),
      session(minutesAgo(1), {
        puzzle: "A",
        windowFocused: off(minutesAgo(1)),
      }),
    ];
    assert.deepEqual(interpret({ sessions }), { A: OPEN });
  });

  it("expires a left tab by when its window lost focus", function () {
    const sessions = [
      session(minutesAgo(30), {
        puzzle: "A",
        windowFocused: off(minutesAgo(11)),
        iframeFocused: off(minutesAgo(1)),
      }),
    ];
    assert.deepEqual(interpret({ sessions }), { A: OPEN });
  });

  it("has no focus while the puzzle list is focused", function () {
    const sessions = [
      session(minutesAgo(5), { windowFocused: on(minutesAgo(1)) }),
      session(minutesAgo(5), {
        puzzle: "A",
        windowFocused: off(minutesAgo(1)),
      }),
    ];
    assert.deepEqual(interpret({ sessions }), { A: OPEN });
  });

  it("picks the newest change when two windows both look focused", function () {
    const sessions = [
      session(minutesAgo(5), { puzzle: "A", windowFocused: on(minutesAgo(2)) }),
      session(minutesAgo(5), {
        puzzle: "B",
        windowFocused: on(new Date(now.getTime() - 1000)),
      }),
    ];
    assert.deepEqual(interpret({ sessions }), { A: OPEN, B: FOCUS });
  });

  it("counts arriving at a puzzle as a change", function () {
    const sessions = [
      session(minutesAgo(1), {
        puzzle: "A",
        windowFocused: on(minutesAgo(30)),
        iframeFocused: off(minutesAgo(30)),
      }),
    ];
    assert.deepEqual(interpret({ sessions }), { A: FOCUS });
  });

  it("keeps focus longer in the sheet", function () {
    const windowFocused = on(minutesAgo(15));
    const inSheet = session(minutesAgo(15), {
      puzzle: "A",
      windowFocused,
      iframeFocused: on(minutesAgo(15)),
    });
    const outOfSheet = session(minutesAgo(15), { puzzle: "A", windowFocused });
    assert.deepEqual(interpret({ sessions: [inSheet] }), { A: FOCUS });
    assert.deepEqual(interpret({ sessions: [outOfSheet] }), { A: OPEN });
  });

  it("restarts the clock when the user clicks out of the sheet", function () {
    const sessions = [
      session(minutesAgo(15), {
        puzzle: "A",
        windowFocused: on(minutesAgo(15)),
        iframeFocused: off(minutesAgo(1)),
      }),
    ];
    assert.deepEqual(interpret({ sessions }), { A: FOCUS });
  });

  it("uses only a tab's newest session after a reconnect", function () {
    const tab = Random.id();
    const oldSession = session(minutesAgo(5), {
      tab,
      puzzle: "A",
      windowFocused: on(minutesAgo(5)),
    });
    const newSession = session(minutesAgo(3), {
      tab,
      puzzle: "B",
      windowFocused: off(minutesAgo(1)),
    });
    for (const sessions of [
      [oldSession, newSession],
      [newSession, oldSession],
    ]) {
      assert.deepEqual(interpret({ sessions }), { B: FOCUS });
    }
  });

  it("is working after recent engagement on an open puzzle", function () {
    const sessions = ["A", "B", "C", "E"].map((puzzle) =>
      session(minutesAgo(30), { puzzle }),
    );
    const rollups = [
      { puzzle: "A", last: { chat: minutesAgo(4) } },
      { puzzle: "B", last: { chat: minutesAgo(6) } },
      { puzzle: "C", last: { docEdit: minutesAgo(9) } },
      { puzzle: "D", last: { chat: minutesAgo(1) } },
      { puzzle: "E", last: { call: minutesAgo(4) } },
    ];
    assert.deepEqual(interpret({ sessions, rollups }), {
      A: WORKING,
      B: OPEN,
      C: WORKING,
      E: WORKING,
    });
  });
});
