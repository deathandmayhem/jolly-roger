// Used to track which users are viewing each puzzle
//
// So long as the server continues running, it can clean up after
// itself (and does so). But if the server process is killed (or dies
// of more natural causes), its server record will stick around, so we
// garbage collect subscriber records based on the updatedAt of the
// server record.

import MeteorUsers from "../lib/models/MeteorUsers";
import Puzzles from "../lib/models/Puzzles";
import { userIsInHunt } from "../lib/permission_stubs";
import subscribersFetch from "../lib/publications/subscribersFetch";
import subscribersInc from "../lib/publications/subscribersInc";
import { registerPeriodicCleanupHook } from "./garbage-collection";
import Subscribers from "./models/Subscribers";
import definePublication from "./publications/definePublication";
import serverId from "./serverId";

// Clean up leaked subscribers from dead servers periodically.
async function cleanupHook(deadServer: string) {
  await Subscribers.removeAsync({ server: deadServer });
}
registerPeriodicCleanupHook(cleanupHook);

async function findPuzzleForMember(userId: string, puzzleId: string) {
  // Hunt members can still open the pages of deleted puzzles
  const puzzle = await Puzzles.findOneAllowingDeletedAsync(puzzleId);
  const user = await MeteorUsers.findOneAsync(userId);
  if (!puzzle || !user || !userIsInHunt(user, puzzle.hunt)) {
    return undefined;
  }
  return puzzle;
}

definePublication(subscribersInc, {
  async run({ puzzleId }) {
    if (!this.userId) {
      return [];
    }

    const puzzle = await findPuzzleForMember(this.userId, puzzleId);
    if (!puzzle) {
      return [];
    }

    const doc = await Subscribers.insertAsync({
      server: serverId,
      connection: this.connection.id,
      user: this.userId,
      name: `puzzle:${puzzle._id}`,
      context: { puzzle: puzzle._id, hunt: puzzle.hunt },
    });
    this.onStop(() => Subscribers.removeAsync(doc));

    return [];
  },
});

definePublication(subscribersFetch, {
  async run({ puzzleId }) {
    if (!this.userId) {
      return [];
    }

    const puzzle = await findPuzzleForMember(this.userId, puzzleId);
    if (!puzzle) {
      return [];
    }

    const name = `puzzle:${puzzle._id}`;
    const users: Record<string, number> = {};

    const cursor = Subscribers.find({ name });
    const handle = await cursor.observeAsync({
      added: (doc) => {
        const { user } = doc;

        if (!Object.hasOwn(users, user)) {
          users[user] = 0;
          this.added("subscribers", `${name}:${user}`, { name, user });
        }

        users[user]! += 1;
      },

      removed: (doc) => {
        const { user } = doc;

        users[user]! -= 1;
        if (users[user] === 0) {
          delete users[user];
          this.removed("subscribers", `${name}:${user}`);
        }
      },
    });
    this.onStop(() => handle.stop());
    this.ready();
    return undefined;
  },
});
