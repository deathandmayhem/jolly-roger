import { Accounts } from "meteor/accounts-base";
import { DDP } from "meteor/ddp";
import { Random } from "meteor/random";
import { assert } from "chai";
import sinon from "sinon";
import type { AttentionStateSignalType } from "../../../../imports/lib/engagement/attentionSignals";
import FeatureFlags from "../../../../imports/lib/models/FeatureFlags";
import MeteorUsers from "../../../../imports/lib/models/MeteorUsers";
import Servers from "../../../../imports/lib/models/Servers";
import reportAttention from "../../../../imports/methods/reportAttention";
import type { AttentionReport } from "../../../../imports/server/attentionLog";
import {
  eventsForReport,
  recordReport,
  trackConnection,
  userChanged,
} from "../../../../imports/server/attentionLog";
import { cleanupDeadServer } from "../../../../imports/server/garbage-collection";
import type { AttentionEventType } from "../../../../imports/server/models/AttentionTransitions";
import AttentionTransitions from "../../../../imports/server/models/AttentionTransitions";
import resetDatabase from "../../../lib/resetDatabase";
import waitForAssertion from "../../../lib/waitForAssertion";
import withWriteFence from "../../../lib/withWriteFence";

function key() {
  return { user: Random.id(), connection: Random.id(), tab: Random.id() };
}

function createUser() {
  return Accounts.createUserAsync({
    email: `${Random.id()}@example.com`,
    password: "password",
  });
}

function rowsFor(user: string) {
  return AttentionTransitions.find({ user }, { sort: { ts: 1 } }).fetchAsync();
}

function render(event: AttentionEventType) {
  return "value" in event ? `${event.signal}:${event.value}` : event.signal;
}

async function eventsFor(user: string) {
  return (await rowsFor(user)).map(render);
}

const opened = [
  "context",
  "tabVisible:true",
  "windowFocused:false",
  "iframeFocused:false",
];

interface TabState {
  hunt?: string;
  puzzle?: string;
  tabVisible: boolean;
  windowFocused: boolean;
  iframeFocused: boolean;
}

const defaultState: TabState = {
  tabVisible: true,
  windowFocused: false,
  iframeFocused: false,
};

function validatedReport(overrides: Partial<TabState> = {}): AttentionReport {
  const state = { ...defaultState, ...overrides };
  const changedAt = new Date();
  return {
    context: { hunt: state.hunt, puzzle: state.puzzle, changedAt },
    signals: {
      tabVisible: { value: state.tabVisible, changedAt },
      windowFocused: { value: state.windowFocused, changedAt },
      iframeFocused: { value: state.iframeFocused, changedAt },
    },
  };
}

function setReportingDisabled(disabled: boolean) {
  return withWriteFence(async () => {
    await FeatureFlags.upsertAsync(
      { name: "disable.attention_reporting" },
      { $set: { type: disabled ? "on" : "off", createdBy: Random.id() } },
    );
  });
}

interface FakeConnection {
  id: string;
  onClose(callback: () => void): void;
  close(): void;
}

// A connection tracked as though it just opened
function openConnection(): FakeConnection {
  const callbacks: (() => void)[] = [];
  const connection = {
    id: Random.id(),
    onClose(callback: () => void) {
      callbacks.push(callback);
    },
    close() {
      for (const callback of callbacks) callback();
    },
  };
  trackConnection(connection);
  return connection;
}

// Meteor.callAsync on the server inherits the connection from the enclosing
// method invocation
function sendReport(
  user: string,
  connection: FakeConnection,
  tab: string,
  overrides: Partial<TabState> = {},
  ages: Partial<Record<"context" | AttentionStateSignalType, number>> = {},
) {
  const state = { ...defaultState, ...overrides };
  const invocation = { userId: user, connection };
  return DDP._CurrentMethodInvocation.withValue(invocation, () =>
    reportAttention.callPromise({
      tab,
      context: {
        huntId: state.hunt,
        puzzleId: state.puzzle,
        age: ages.context ?? 0,
      },
      signals: {
        tabVisible: { value: state.tabVisible, age: ages.tabVisible ?? 0 },
        windowFocused: {
          value: state.windowFocused,
          age: ages.windowFocused ?? 0,
        },
        iframeFocused: {
          value: state.iframeFocused,
          age: ages.iframeFocused ?? 0,
        },
      },
    }),
  );
}

function insertTransition(
  k: ReturnType<typeof key>,
  server: string,
  signal: "context" | "close",
  ts: Date,
) {
  return AttentionTransitions.insertAsync({
    ...k,
    server,
    ...(signal === "context" ? { signal, changedAt: ts } : { signal }),
    ts,
  });
}

function closesFor(k: ReturnType<typeof key>) {
  return AttentionTransitions.find({
    connection: k.connection,
    signal: "close",
  }).fetchAsync();
}

describe("eventsForReport", function () {
  it("opens with the context, then every signal", function () {
    const report: AttentionReport = {
      context: { hunt: "h", changedAt: new Date(1000) },
      signals: {
        tabVisible: { value: true, changedAt: new Date(2000) },
        windowFocused: { value: false, changedAt: new Date(3000) },
        iframeFocused: { value: false, changedAt: new Date(4000) },
      },
    };

    const events = eventsForReport(undefined, report);

    assert.deepEqual(events.map(render), opened);
    assert.deepEqual(
      events.map((event) =>
        "changedAt" in event ? event.changedAt.getTime() : undefined,
      ),
      [1000, 2000, 3000, 4000],
    );
  });

  it("writes nothing when nothing changed", function () {
    assert.deepEqual(eventsForReport(validatedReport(), validatedReport()), []);
  });

  it("writes only the values that changed", function () {
    const previous = validatedReport({ windowFocused: true });

    assert.deepEqual(eventsForReport(previous, validatedReport()).map(render), [
      "windowFocused:false",
    ]);
  });

  it("writes falling signals before the navigation and rising signals after it", function () {
    const previous = validatedReport({
      hunt: "h",
      puzzle: "a",
      tabVisible: false,
      iframeFocused: true,
    });
    const next = validatedReport({ hunt: "h", puzzle: "b" });

    assert.deepEqual(eventsForReport(previous, next).map(render), [
      "iframeFocused:false",
      "context",
      "tabVisible:true",
    ]);
  });

  it("treats a change of puzzle alone as navigation", function () {
    const previous = validatedReport({ hunt: "h", puzzle: "p" });

    const events = eventsForReport(previous, validatedReport({ hunt: "h" }));

    assert.lengthOf(events, 1);
    const [event] = events;
    assert(event?.signal === "context");
    assert.equal(event.hunt, "h");
    assert.isUndefined(event.puzzle);
  });
});

describe("attention log", function () {
  beforeEach(async function () {
    await resetDatabase("attention log");
  });

  afterEach(function () {
    sinon.restore();
  });

  it("sequences the disconnect close after the report's events", async function () {
    const connection = openConnection();
    const writes: string[] = [];
    const insertAsync =
      AttentionTransitions.insertAsync.bind(AttentionTransitions);
    sinon.stub(AttentionTransitions, "insertAsync").callsFake(async (doc) => {
      writes.push(`start ${doc.signal}`);
      const id = await insertAsync(doc);
      writes.push(`end ${doc.signal}`);
      return id;
    });

    void recordReport(
      { user: Random.id(), connection: connection.id, tab: Random.id() },
      validatedReport(),
    );
    connection.close();

    await waitForAssertion(() => {
      assert.deepEqual(writes, [
        "start context",
        "end context",
        "start tabVisible",
        "end tabVisible",
        "start windowFocused",
        "end windowFocused",
        "start iframeFocused",
        "end iframeFocused",
        "start close",
        "end close",
      ]);
    });
  });

  it("writes nothing for a repeated report", async function () {
    const user = await createUser();
    const tab = Random.id();
    const connection = openConnection();

    await sendReport(user, connection, tab);
    await sendReport(user, connection, tab);

    assert.deepEqual(await eventsFor(user), opened);
    connection.close();
  });

  it("dates each change by the age the client reported", async function () {
    const user = await createUser();
    const connection = openConnection();

    const before = Date.now();
    await sendReport(
      user,
      connection,
      Random.id(),
      {},
      { context: 60000, tabVisible: 120000 },
    );
    const after = Date.now();

    const rows = await rowsFor(user);
    const context = rows.find((row) => row.signal === "context");
    assert(context?.signal === "context");
    assert.isAtLeast(context.changedAt.getTime(), before - 60000);
    assert.isAtMost(context.changedAt.getTime(), after - 60000);
    const tabVisible = rows.find((row) => row.signal === "tabVisible");
    assert(tabVisible?.signal === "tabVisible");
    assert.isAtLeast(tabVisible.changedAt.getTime(), before - 120000);
    assert.isAtMost(tabVisible.changedAt.getTime(), after - 120000);
    connection.close();
  });

  it("records the hunt once the user joins it", async function () {
    const user = await createUser();
    const hunt = Random.id();
    const tab = Random.id();
    const connection = openConnection();
    const report = () => sendReport(user, connection, tab, { hunt });
    const contextHunts = async () =>
      (await rowsFor(user)).flatMap((row) =>
        row.signal === "context" ? [row.hunt] : [],
      );

    await report();
    assert.deepEqual(await contextHunts(), [undefined]);

    await MeteorUsers.updateAsync(user, { $addToSet: { hunts: hunt } });
    await report();
    assert.deepEqual(await contextHunts(), [undefined, hunt]);
    connection.close();
  });

  it("drops reports from a connection that has already closed", async function () {
    const user = await createUser();
    const tab = Random.id();
    const connection = openConnection();

    await sendReport(user, connection, tab);
    connection.close();
    const closed = [...opened, "close"];
    await waitForAssertion(async () => {
      assert.deepEqual(await eventsFor(user), closed);
    });

    // A report that was still in flight when the connection closed
    await sendReport(user, connection, tab);
    assert.deepEqual(await eventsFor(user), closed);
  });

  it("closes both sessions when a user logs out and back in on one connection", async function () {
    const connection = openConnection();
    const k = {
      user: Random.id(),
      connection: connection.id,
      tab: Random.id(),
    };

    void recordReport(k, validatedReport());
    userChanged(connection.id, undefined);
    // The same user logs back in on the same connection before the logout close
    // has been written
    await recordReport(k, validatedReport());
    connection.close();

    await waitForAssertion(async () => {
      assert.deepEqual(await eventsFor(k.user), [
        ...opened,
        "close",
        ...opened,
        "close",
      ]);
    });
  });

  it("closes the previous user's tab when a connection reports as someone else", async function () {
    const before = Random.id();
    const after = Random.id();
    const tab = Random.id();
    const connection = openConnection();

    await recordReport(
      { user: before, connection: connection.id, tab },
      validatedReport(),
    );
    await recordReport(
      { user: after, connection: connection.id, tab },
      validatedReport(),
    );

    assert.deepEqual(await eventsFor(before), [...opened, "close"]);
    assert.deepEqual(await eventsFor(after), opened);
    connection.close();
  });

  it("closes each connection still open on a dead server", async function () {
    const deadServer = Random.id();
    const now = new Date();
    await Servers.insertAsync({
      _id: deadServer,
      hostname: "dead",
      pid: 1,
      createdAt: now,
      updatedAt: now,
    });

    const navigated = key();
    const day1 = new Date(2026, 0, 1);
    const day2 = new Date(2026, 0, 2);
    await insertTransition(navigated, deadServer, "context", day1);
    await insertTransition(navigated, deadServer, "context", day2);
    const closed = key();
    await insertTransition(closed, deadServer, "context", day1);
    await insertTransition(closed, deadServer, "close", day2);
    const elsewhere = key();
    await insertTransition(elsewhere, Random.id(), "context", day1);

    await cleanupDeadServer(deadServer);

    assert.lengthOf(await closesFor(navigated), 1);
    assert.lengthOf(await closesFor(closed), 1);
    assert.lengthOf(await closesFor(elsewhere), 0);
  });

  describe("circuit breaker", function () {
    afterEach(async function () {
      await setReportingDisabled(false);
    });

    it("closes every reported tab when turned on, and discards reports until turned off", async function () {
      const user = await createUser();
      const tab = Random.id();
      const connection = openConnection();
      const report = () => sendReport(user, connection, tab);

      await report();
      await setReportingDisabled(true);
      const closed = [...opened, "close"];
      await waitForAssertion(async () => {
        assert.deepEqual(await eventsFor(user), closed);
      });

      await report();
      assert.deepEqual(await eventsFor(user), closed);

      // Reopened, and closed again on disconnect
      await setReportingDisabled(false);
      await report();
      connection.close();
      await waitForAssertion(async () => {
        assert.deepEqual(await eventsFor(user), [...closed, ...closed]);
      });
    });
  });
});
