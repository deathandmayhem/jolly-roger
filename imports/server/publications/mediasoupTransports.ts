import { Meteor } from "meteor/meteor";
import Flags from "../../Flags";
import ConnectAcks from "../../lib/models/mediasoup/ConnectAcks";
import ConnectRequests from "../../lib/models/mediasoup/ConnectRequests";
import ConsumerAcks from "../../lib/models/mediasoup/ConsumerAcks";
import Consumers from "../../lib/models/mediasoup/Consumers";
import Routers from "../../lib/models/mediasoup/Routers";
import TransportRequests from "../../lib/models/mediasoup/TransportRequests";
import Transports from "../../lib/models/mediasoup/Transports";
import mediasoupTransports from "../../lib/publications/mediasoupTransports";
import { ownPeer } from "../access";
import serverId from "../serverId";
import definePublication from "./definePublication";

definePublication(mediasoupTransports, {
  access: ownPeer,
  hasSideEffects: true,
  async run({ rtpCapabilities }, { peer }) {
    if (await Flags.activeAsync("disable.webrtc")) {
      throw new Meteor.Error(403, "WebRTC disabled");
    }

    const router = await Routers.findOneAsync({ call: peer.call });
    if (!router) {
      throw new Meteor.Error(404, "Router not found");
    }

    const transportRequest = await TransportRequests.insertAsync({
      createdServer: serverId,
      routedServer: router.createdServer,
      call: peer.call,
      peer: peer._id,
      rtpCapabilities,
    });

    this.onStop(async () => {
      await TransportRequests.removeAsync(transportRequest);
      await ConnectRequests.removeAsync({ transportRequest });
      await ConnectAcks.removeAsync({ transportRequest });
      await ConsumerAcks.removeAsync({ transportRequest });
    });

    return [
      TransportRequests.find(transportRequest),
      Transports.find({ transportRequest }),
      ConnectRequests.find({ transportRequest }),
      ConnectAcks.find({ transportRequest }),
      Consumers.find({ transportRequest }),
      ConsumerAcks.find({ transportRequest }),
    ];
  },
});
