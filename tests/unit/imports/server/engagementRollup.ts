import { Accounts } from "meteor/accounts-base";
import { DDP } from "meteor/ddp";
import { Random } from "meteor/random";
import { assert } from "chai";
import { ACTIVITY_GRANULARITY } from "../../../../imports/lib/config/activityTracking";
import Documents from "../../../../imports/lib/models/Documents";
import EngagementRollups from "../../../../imports/lib/models/EngagementRollups";
import Hunts from "../../../../imports/lib/models/Hunts";
import MeteorUsers from "../../../../imports/lib/models/MeteorUsers";
import Puzzles from "../../../../imports/lib/models/Puzzles";
import roundedTime from "../../../../imports/lib/roundedTime";
import createGuessInternal from "../../../../imports/server/createGuessInternal";
import { rebuildEngagementRollup } from "../../../../imports/server/engagementRollup";
import { recordDriveChanges } from "../../../../imports/server/gdriveActivityFetcher";
import recordCallPresence from "../../../../imports/server/recordCallPresence";
import sendChatMessageInternal from "../../../../imports/server/sendChatMessageInternal";
import resetDatabase from "../../../lib/resetDatabase";

async function rollupFor(user: string) {
  const docs = await EngagementRollups.find({ user }).fetchAsync();
  assert.lengthOf(docs, 1);
  return docs[0]!;
}

async function createSolver() {
  const user = await Accounts.createUserAsync({
    email: "solver@example.com",
    password: "password",
  });
  const hunt = await Hunts.insertAsync({
    name: "Engagement rollup test hunt",
    hasGuessQueue: true,
    createdBy: user,
  });
  const puzzle = await Puzzles.insertAsync({
    hunt,
    title: "Engagement rollup test puzzle",
    answers: [],
    expectedAnswerCount: 1,
    createdBy: user,
  });
  const googleAccountId = Random.id();
  await MeteorUsers.updateAsync(user, {
    $set: { googleAccountId, hunts: [hunt] },
  });
  const fileId = Random.id();
  await Documents.insertAsync({
    hunt,
    puzzle,
    provider: "google",
    value: { type: "spreadsheet", id: fileId },
    createdBy: user,
  });
  return { user, hunt, puzzle, googleAccountId, fileId };
}

describe("engagement rollup", function () {
  beforeEach(async function () {
    await resetDatabase("engagement rollup");
  });

  it("counts each edit bucket once and keeps the latest exact edit time", async function () {
    const { user, googleAccountId, fileId } = await createSolver();
    const bucket = roundedTime(
      ACTIVITY_GRANULARITY,
      new Date("2027-01-16T12:00:00Z"),
    );
    const first = new Date(bucket.getTime() + 1);
    const later = new Date(bucket.getTime() + ACTIVITY_GRANULARITY - 1);
    const next = new Date(bucket.getTime() + ACTIVITY_GRANULARITY);

    await recordDriveChanges(first, [fileId], [googleAccountId]);
    await recordDriveChanges(later, [fileId], [googleAccountId]);
    // the next poll re-reads the first edit
    await recordDriveChanges(first, [fileId], [googleAccountId]);

    let rollup = await rollupFor(user);
    assert.equal(rollup.count.docEdit, 1);
    assert.deepEqual(rollup.last.docEdit, later);

    await recordDriveChanges(next, [fileId], [googleAccountId]);

    rollup = await rollupFor(user);
    assert.equal(rollup.count.docEdit, 2);
  });

  it("counts each call presence bucket once and keeps the time last seen", async function () {
    const user = Random.id();
    const presence = { hunt: Random.id(), call: Random.id(), user };
    const b2 = roundedTime(ACTIVITY_GRANULARITY);
    const b1 = new Date(b2.getTime() - ACTIVITY_GRANULARITY);

    await recordCallPresence({ ...presence, ts: b1 });
    await recordCallPresence({ ...presence, ts: b2 });
    const lastSeen = new Date();
    await recordCallPresence({ ...presence, ts: b2 });

    const rollup = await rollupFor(user);
    assert.equal(rollup.count.call, 2);
    assert.isAtLeast(rollup.last.call!.getTime(), lastSeen.getTime());
  });

  it("rebuilds what the live paths recorded", async function () {
    const { user, hunt, puzzle, googleAccountId, fileId } =
      await createSolver();

    await DDP._CurrentMethodInvocation.withValue({ userId: user }, async () => {
      const content = {
        type: "message" as const,
        children: [{ text: "hello" }],
      };
      await sendChatMessageInternal({
        puzzleId: puzzle,
        content,
        sender: user,
      });
      await sendChatMessageInternal({
        puzzleId: puzzle,
        content,
        sender: undefined,
      });
      await createGuessInternal({
        hunt,
        puzzle,
        guess: "ANSWER",
        state: "pending",
      });
    });
    const edit = new Date("2027-01-16T12:01:23.456Z");
    await recordDriveChanges(edit, [fileId], [googleAccountId]);
    await recordDriveChanges(
      new Date(edit.getTime() + ACTIVITY_GRANULARITY),
      [fileId],
      [googleAccountId],
    );
    await recordDriveChanges(edit, [fileId], [Random.id()]);
    const bucket = roundedTime(ACTIVITY_GRANULARITY);
    await recordCallPresence({
      hunt,
      call: puzzle,
      user,
      ts: new Date(bucket.getTime() - ACTIVITY_GRANULARITY),
    });
    await recordCallPresence({ hunt, call: puzzle, user, ts: bucket });

    assert.lengthOf(await EngagementRollups.find().fetchAsync(), 1);
    const live = await rollupFor(user);
    await EngagementRollups.removeAsync({});
    await rebuildEngagementRollup();
    await rebuildEngagementRollup();

    assert.lengthOf(await EngagementRollups.find().fetchAsync(), 1);
    const rebuilt = await rollupFor(user);
    assert.equal(rebuilt.hunt, live.hunt);
    assert.equal(rebuilt.puzzle, live.puzzle);
    assert.deepEqual(rebuilt.count, live.count);
    assert.deepEqual(rebuilt.last, {
      ...live.last,
      docEdit: roundedTime(ACTIVITY_GRANULARITY, live.last.docEdit),
      call: bucket,
    });
  });
});
