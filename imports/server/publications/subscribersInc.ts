import subscribersInc from "../../lib/publications/subscribersInc";
import { puzzleMemberAllowingDeleted } from "../access";
import Subscribers from "../models/Subscribers";
import serverId from "../serverId";
import definePublication from "./definePublication";

definePublication(subscribersInc, {
  access: puzzleMemberAllowingDeleted,
  hasSideEffects: true,
  async run(_, { user, puzzle }) {
    const doc = await Subscribers.insertAsync({
      server: serverId,
      connection: this.connection.id,
      user: user._id,
      name: `puzzle:${puzzle._id}`,
      context: { puzzle: puzzle._id, hunt: puzzle.hunt },
    });
    this.onStop(() => Subscribers.removeAsync(doc));

    return [];
  },
});
