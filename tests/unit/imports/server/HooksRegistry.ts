import { assert } from "chai";
import HooksRegistry from "../../../../imports/server/hooks/HooksRegistry";

describe("HooksRegistry", function () {
  it("runs later hooks after an earlier one throws", async function () {
    const registry = new HooksRegistry();
    const seen: string[] = [];
    registry.addHookSet({
      name: "Throws",
      onAnnouncement() {
        throw new Error("boom");
      },
    });
    registry.addHookSet({
      name: "Records",
      onAnnouncement(announcementId) {
        seen.push(announcementId);
      },
    });

    await registry.runAnnouncementHooks("a1");
    assert.deepEqual(seen, ["a1"]);
  });

  it("passes every argument through", async function () {
    const registry = new HooksRegistry();
    const seen: [string, string][] = [];
    registry.addHookSet({
      name: "Records",
      onPuzzleSolved(puzzleId, answer) {
        seen.push([puzzleId, answer]);
      },
    });

    await registry.runPuzzleSolvedHooks("p1", "ANSWER");
    assert.deepEqual(seen, [["p1", "ANSWER"]]);
  });
});
