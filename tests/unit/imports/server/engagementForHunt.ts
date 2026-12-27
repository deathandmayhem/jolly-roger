import { Random } from "meteor/random";
import { assert } from "chai";
import sinon from "sinon";
import EngagementRollups from "../../../../imports/lib/models/EngagementRollups";
import { ENGAGEMENT_COLLECTION } from "../../../../imports/lib/publications/engagementForHunt";
import AttentionStates from "../../../../imports/server/models/AttentionStates";
import { HuntEngagementTracker } from "../../../../imports/server/publications/engagementForHunt";
import resetDatabase from "../../../lib/resetDatabase";
import StubSubscription from "../../../lib/StubSubscription";
import waitForAssertion from "../../../lib/waitForAssertion";
import withWriteFence from "../../../lib/withWriteFence";

const MINUTE = 60 * 1000;

describe("engagementForHunt", function () {
  const hunt = Random.id();
  const puzzle = Random.id();
  const user = Random.id();

  let subs: StubSubscription[] = [];

  function makeSub() {
    const sub = new StubSubscription();
    subs.push(sub);
    return sub;
  }

  function rows(sub: StubSubscription) {
    return [...(sub.data.get(ENGAGEMENT_COLLECTION)?.values() ?? [])];
  }

  // A tab that has been focused on the puzzle since it arrived a minute ago
  function insertSession() {
    const arrivedAt = new Date(Date.now() - MINUTE);
    return AttentionStates.insertAsync({
      user,
      tab: Random.id(),
      connection: Random.id(),
      hunt,
      puzzle,
      arrivedAt,
      windowFocused: { value: true, changedAt: arrivedAt },
    });
  }

  const focusedRow = {
    _id: `${puzzle}/${user}`,
    hunt,
    puzzle,
    user,
    working: false,
    focus: true,
  };

  beforeEach(async function () {
    await resetDatabase("engagementForHunt");
  });

  afterEach(function () {
    subs.forEach((sub) => {
      sub.stop();
    });
    subs = [];
  });

  it("publishes a row for each open puzzle and removes it when the session ends", async function () {
    const sub = makeSub();
    const tracker = HuntEngagementTracker.get(hunt);
    await tracker.addSubscription(sub);
    assert.isEmpty(rows(sub));

    let sessionId!: string;
    await withWriteFence(async () => {
      sessionId = await insertSession();
    });
    tracker.recompute();
    assert.deepEqual(rows(sub), [focusedRow]);

    await withWriteFence(async () => {
      const now = new Date();
      await EngagementRollups.insertAsync({
        user,
        hunt,
        puzzle,
        lastActivity: now,
        last: { chat: now },
        count: { chat: 1 },
      });
    });
    tracker.recompute();
    assert.deepEqual(rows(sub), [{ ...focusedRow, working: true }]);

    await withWriteFence(async () => {
      await AttentionStates.removeAsync(sessionId);
    });
    tracker.recompute();
    assert.isEmpty(rows(sub));
  });

  it("sends nothing when an alt-tab leaves the status unchanged", async function () {
    const sessionId = await insertSession();
    const sub = makeSub();
    const tracker = HuntEngagementTracker.get(hunt);
    await tracker.addSubscription(sub);
    assert.equal(sub.messageCount, 1);

    await withWriteFence(async () => {
      await AttentionStates.updateAsync(sessionId, {
        $set: { windowFocused: { value: false, changedAt: new Date() } },
      });
    });
    tracker.recompute();
    assert.equal(sub.messageCount, 1);
    assert.deepEqual(rows(sub), [focusedRow]);
  });

  it("expires focus with no new writes", async function () {
    await insertSession();
    const sub = makeSub();
    const tracker = HuntEngagementTracker.get(hunt);
    await tracker.addSubscription(sub);
    assert.deepEqual(rows(sub), [focusedRow]);

    tracker.recompute(new Date(Date.now() + 11 * MINUTE));
    assert.deepEqual(rows(sub), [{ ...focusedRow, focus: false }]);
  });

  it("replaces a tracker whose last subscriber left during startup", async function () {
    await insertSession();
    const abandoned = HuntEngagementTracker.get(hunt);
    const abandonedRecompute = sinon.spy(abandoned, "recompute");
    const leaver = makeSub();
    const started = abandoned.addSubscription(leaver);
    leaver.stop();
    await started;

    const tracker = HuntEngagementTracker.get(hunt);
    assert.notStrictEqual(tracker, abandoned);
    const sub = makeSub();
    await tracker.addSubscription(sub);
    assert.deepEqual(rows(sub), [focusedRow]);

    // The abandoned tracker's timer would have started first, so by now it
    // would have fired too
    const recompute = sinon.spy(tracker, "recompute");
    await waitForAssertion(() => sinon.assert.called(recompute));
    sinon.assert.notCalled(abandonedRecompute);
  });
});
