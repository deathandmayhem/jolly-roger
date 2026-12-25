import { Random } from "meteor/random";
import { FIREHOSE_COUNTS_COLLECTION } from "../../lib/config/firehose";
import ChatMessages from "../../lib/models/ChatMessages";
import MeteorUsers from "../../lib/models/MeteorUsers";
import firehoseCount from "../../lib/publications/firehoseCount";
import definePublication from "./definePublication";

// Counts a hunt's older messages once, instead of observing them, because an
// observer would keep them all in memory. The count can't go stale: deleting a
// message only clears its content. Clients already have all of the newer
// messages, so they can count those themselves.
definePublication(firehoseCount, {
  async run({ huntId, before }) {
    if (!this.userId) {
      return [];
    }

    const user = await MeteorUsers.findOneAsync(this.userId);
    if (!user?.hunts?.includes(huntId)) {
      return [];
    }

    // If the client's clock is fast, `before` might not have happened yet
    const countedBefore = new Date(Math.min(before.getTime(), Date.now()));
    const count = await ChatMessages.find({
      hunt: huntId,
      timestamp: { $lt: countedBefore },
    }).countAsync();
    this.added(FIREHOSE_COUNTS_COLLECTION, Random.id(), {
      huntId,
      before: countedBefore,
      count,
    });
    this.ready();
    return undefined;
  },
});
