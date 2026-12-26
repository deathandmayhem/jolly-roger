import { assert } from "chai";
import partitionChatNotifications from "../../../../imports/client/chatNotificationGroups";
import type { ChatMessageContentType } from "../../../../imports/lib/models/ChatMessages";
import type { ChatNotificationType } from "../../../../imports/lib/models/ChatNotifications";

const SELF = "selfUserId";
const OTHER = "otherUserId";
const HUNT = "huntId";

function notification(
  _id: string,
  puzzle: string,
  time: number,
  children: ChatMessageContentType["children"] = [{ text: "a cryptic clue" }],
): ChatNotificationType {
  return {
    _id,
    user: SELF,
    sender: OTHER,
    puzzle,
    hunt: HUNT,
    content: { type: "message", children },
    timestamp: new Date(time),
    createdAt: new Date(time),
    createdBy: SELF,
    updatedAt: new Date(time),
    deleted: false,
  };
}

describe("partitionChatNotifications", () => {
  it("groups dingword matches by puzzle, newest group first", () => {
    const n1 = notification("n1", "puzzleA", 1);
    const n2 = notification("n2", "puzzleB", 2);
    const n3 = notification("n3", "puzzleA", 3);

    const { mentions, dingwordGroups } = partitionChatNotifications(
      [n1, n2, n3],
      SELF,
      new Map(),
    );

    assert.deepEqual(mentions, []);
    assert.deepEqual(
      dingwordGroups.map((g) => g.puzzle),
      ["puzzleA", "puzzleB"],
    );
    assert.deepEqual(
      dingwordGroups[0]!.notifications.map((n) => n._id),
      ["n1", "n3"],
    );
  });

  it("treats an @-mention of the user as a mention even if it also matched a dingword", () => {
    const n = notification("n", "puzzleA", 1, [
      { text: "cryptic " },
      { type: "mention", userId: SELF },
    ]);

    const { mentions, dingwordGroups } = partitionChatNotifications(
      [n],
      SELF,
      new Map(),
    );

    assert.deepEqual(mentions, [n]);
    assert.deepEqual(dingwordGroups, []);
  });

  it("treats a role mention of a held role as a mention", () => {
    const n = notification("n", "puzzleA", 1, [
      { type: "role-mention", roleId: "operator" },
    ]);

    const { mentions, dingwordGroups } = partitionChatNotifications(
      [n],
      SELF,
      new Map([[HUNT, ["operator"]]]),
    );

    assert.deepEqual(mentions, [n]);
    assert.deepEqual(dingwordGroups, []);
  });

  it("treats a role mention of an unheld role as a dingword match", () => {
    const n = notification("n", "puzzleA", 1, [
      { text: "cryptic " },
      { type: "role-mention", roleId: "operator" },
    ]);

    const { mentions, dingwordGroups } = partitionChatNotifications(
      [n],
      SELF,
      new Map(),
    );

    assert.deepEqual(mentions, []);
    assert.deepEqual(
      dingwordGroups.map((g) => g.notifications),
      [[n]],
    );
  });

  it("treats an @-mention of someone else as a dingword match", () => {
    const n = notification("n", "puzzleA", 1, [
      { text: "cryptic " },
      { type: "mention", userId: OTHER },
    ]);

    const { mentions, dingwordGroups } = partitionChatNotifications(
      [n],
      SELF,
      new Map(),
    );

    assert.deepEqual(mentions, []);
    assert.deepEqual(
      dingwordGroups.map((g) => g.notifications),
      [[n]],
    );
  });
});
