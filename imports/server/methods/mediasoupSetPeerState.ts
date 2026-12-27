import { Meteor } from "meteor/meteor";
import Flags from "../../Flags";
import Peers from "../../lib/models/mediasoup/Peers";
import mediasoupSetPeerState from "../../methods/mediasoupSetPeerState";
import { ownPeer } from "../access";
import defineMethod from "./defineMethod";

defineMethod(mediasoupSetPeerState, {
  access: ownPeer,
  async run({ peerId, state }) {
    if (await Flags.activeAsync("disable.webrtc")) {
      throw new Meteor.Error(403, "WebRTC disabled");
    }

    await Peers.updateAsync(
      {
        _id: peerId,
        // If a user has been remote muted, they aren't allowed to change their
        // state until they acknowledge the remote mute
        remoteMutedBy: undefined,
      },
      {
        $set: {
          muted: state !== "active",
          deafened: state === "deafened",
        },
      },
    );
  },
});
