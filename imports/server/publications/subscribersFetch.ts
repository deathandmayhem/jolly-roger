import subscribersFetch from "../../lib/publications/subscribersFetch";
import findPuzzleForMember from "../findPuzzleForMember";
import Subscribers from "../models/Subscribers";
import definePublication from "./definePublication";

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
