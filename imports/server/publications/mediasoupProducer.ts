import { Meteor } from "meteor/meteor";
import Flags from "../../Flags";
import ProducerClients from "../../lib/models/mediasoup/ProducerClients";
import ProducerServers from "../../lib/models/mediasoup/ProducerServers";
import mediasoupProducer from "../../lib/publications/mediasoupProducer";
import { ownTransport } from "../access";
import serverId from "../serverId";
import definePublication from "./definePublication";

definePublication(mediasoupProducer, {
  access: ownTransport,
  hasSideEffects: true,
  async run({ trackId, kind, rtpParameters, paused }, { transport }) {
    if (await Flags.activeAsync("disable.webrtc")) {
      throw new Meteor.Error(403, "WebRTC disabled");
    }

    const producerClientId = await ProducerClients.insertAsync({
      createdServer: serverId,
      routedServer: transport.createdServer,
      call: transport.call,
      peer: transport.peer,
      transport: transport._id,
      transportRequest: transport.transportRequest,
      trackId,
      kind,
      rtpParameters,
      paused,
    });

    this.onStop(async () => {
      await ProducerClients.removeAsync(producerClientId);
    });

    return [
      ProducerClients.find(producerClientId),
      ProducerServers.find({ producerClient: producerClientId }),
    ];
  },
});
