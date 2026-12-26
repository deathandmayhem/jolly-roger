import { Meteor } from "meteor/meteor";
import MeteorUsers from "../../lib/models/MeteorUsers";
import CallHistories from "../../lib/models/mediasoup/CallHistories";
import Peers from "../../lib/models/mediasoup/Peers";
import { userMayJoinCallsForHunt } from "../../lib/permission_stubs";
import mediasoupMetadata from "../../lib/publications/mediasoupMetadata";
import definePublication from "./definePublication";

definePublication(mediasoupMetadata, {
  async run({ huntId: hunt, callId: call }) {
    if (!this.userId) {
      throw new Meteor.Error(401, "Not logged in");
    }

    if (
      !userMayJoinCallsForHunt(
        await MeteorUsers.findOneAsync(this.userId),
        hunt,
      )
    ) {
      throw new Meteor.Error(403, "Not a member of this hunt");
    }

    return [Peers.find({ hunt, call }), CallHistories.find({ hunt, call })];
  },
});
