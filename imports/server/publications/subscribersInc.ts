import subscribersInc from "../../lib/publications/subscribersInc";
import findPuzzleForMember from "../findPuzzleForMember";
import Subscribers from "../models/Subscribers";
import serverId from "../serverId";
import definePublication from "./definePublication";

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
