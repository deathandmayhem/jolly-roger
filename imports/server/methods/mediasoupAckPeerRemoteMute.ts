import { Meteor } from "meteor/meteor";
import Flags from "../../Flags";
import Peers from "../../lib/models/mediasoup/Peers";
import mediasoupAckPeerRemoteMute from "../../methods/mediasoupAckPeerRemoteMute";
import { ownPeer } from "../access";
import defineMethod from "./defineMethod";

defineMethod(mediasoupAckPeerRemoteMute, {
  access: ownPeer,
  async run(_args, { peer }) {
    if (await Flags.activeAsync("disable.webrtc")) {
      throw new Meteor.Error(403, "WebRTC disabled");
    }

    await Peers.updateAsync(peer._id, {
      $set: {
        muted: true,
      },
      $unset: {
        remoteMutedBy: 1,
      },
    });
  },
});
