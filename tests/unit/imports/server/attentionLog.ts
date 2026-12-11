import { DDP } from "meteor/ddp";
import { Random } from "meteor/random";
import { assert } from "chai";
import sinon from "sinon";
import FeatureFlags from "../../../../imports/lib/models/FeatureFlags";
import Servers from "../../../../imports/lib/models/Servers";
import reportAttentionContext from "../../../../imports/methods/reportAttentionContext";
import reportAttentionTransition from "../../../../imports/methods/reportAttentionTransition";
import {
  appendContext,
  reportContext,
  trackConnection,
  userChanged,
} from "../../../../imports/server/attentionLog";
import { cleanupDeadServer } from "../../../../imports/server/garbage-collection";
import AttentionTransitions from "../../../../imports/server/models/AttentionTransitions";
import resetDatabase from "../../../lib/resetDatabase";
import waitForAssertion from "../../../lib/waitForAssertion";
import withWriteFence from "../../../lib/withWriteFence";

function key() {
  return { user: Random.id(), connection: Random.id(), tab: Random.id() };
}

function rowsFor(user: string) {
  return AttentionTransitions.find({ user }, { sort: { ts: 1 } }).fetchAsync();
}

async function eventsFor(user: string) {
  return (await rowsFor(user)).map((row) =>
    "value" in row ? `${row.signal}:${row.value}` : row.signal,
  );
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

// Report a tab's context and one signal through the methods. (Meteor.callAsync
// on the server inherits the connection from the enclosing method invocation)
function reportAs(user: string, connection: FakeConnection, tab: string) {
  const invocation = { userId: user, connection };
  return DDP._CurrentMethodInvocation.withValue(invocation, async () => {
    await reportAttentionContext.callPromise({ tab, dedupKey: Random.id() });
    await reportAttentionTransition.callPromise({
      tab,
      signal: "tabVisible",
      value: true,
      dedupKey: Random.id(),
    });
  });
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
    signal,
    ts,
    dedupKey: Random.id(),
  });
}

function closesFor(k: ReturnType<typeof key>) {
  return AttentionTransitions.find({
    connection: k.connection,
    signal: "close",
  }).fetchAsync();
}

describe("attention log", function () {
  beforeEach(async function () {
    await resetDatabase("attention log");
  });

  afterEach(function () {
    sinon.restore();
  });

  it("does not duplicate a report replayed with the same dedupKey", async function () {
    const k = key();
    await appendContext(k, {}, "dk1", new Date());
    await appendContext(k, {}, "dk1", new Date());

    assert.lengthOf(await rowsFor(k.user), 1);
  });

  it("sequences the disconnect close after the context event", async function () {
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

    void reportContext(
      { user: Random.id(), connection: connection.id, tab: Random.id() },
      {},
      Random.id(),
    );
    connection.close();

    await waitForAssertion(() => {
      assert.deepEqual(writes, [
        "start context",
        "end context",
        "start close",
        "end close",
      ]);
    });
  });

  it("drops reports from a connection that has already closed", async function () {
    const user = Random.id();
    const tab = Random.id();
    const connection = openConnection();

    await reportAs(user, connection, tab);
    connection.close();
    const closed = ["context", "tabVisible:true", "close"];
    await waitForAssertion(async () => {
      assert.deepEqual(await eventsFor(user), closed);
    });

    // A report that was still in flight when the connection closed
    await reportAs(user, connection, tab);
    assert.deepEqual(await eventsFor(user), closed);
  });

  it("closes both sessions when a user logs out and back in on one connection", async function () {
    const connection = openConnection();
    const k = {
      user: Random.id(),
      connection: connection.id,
      tab: Random.id(),
    };

    void reportContext(k, {}, Random.id());
    userChanged(connection.id, undefined);
    // The same user logs back in on the same connection before the logout close
    // has been written
    await reportContext(k, {}, Random.id());
    connection.close();

    await waitForAssertion(async () => {
      assert.deepEqual(await eventsFor(k.user), [
        "context",
        "close",
        "context",
        "close",
      ]);
    });
  });

  it("closes the previous user's tab when a connection reports as someone else", async function () {
    const before = Random.id();
    const after = Random.id();
    const tab = Random.id();
    const connection = openConnection();

    await reportContext(
      { user: before, connection: connection.id, tab },
      {},
      Random.id(),
    );
    await reportContext(
      { user: after, connection: connection.id, tab },
      {},
      Random.id(),
    );

    assert.deepEqual(await eventsFor(before), ["context", "close"]);
    assert.deepEqual(await eventsFor(after), ["context"]);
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
      const user = Random.id();
      const tab = Random.id();
      const connection = openConnection();
      const report = () => reportAs(user, connection, tab);

      await report();
      await setReportingDisabled(true);
      const closed = ["context", "tabVisible:true", "close"];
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
        assert.deepEqual(await eventsFor(user), [
          "context",
          "tabVisible:true",
          "close",
          "context",
          "tabVisible:true",
          "close",
        ]);
      });
    });
  });
});
