import { Meteor } from "meteor/meteor";
import Flags from "../../Flags";
import ProducerClients from "../../lib/models/mediasoup/ProducerClients";
import ProducerServers from "../../lib/models/mediasoup/ProducerServers";
import Transports from "../../lib/models/mediasoup/Transports";
import mediasoupProducer from "../../lib/publications/mediasoupProducer";
import serverId from "../serverId";
import definePublication from "./definePublication";

definePublication(mediasoupProducer, {
  async run({ transportId, trackId, kind, rtpParameters, paused }) {
    if (!this.userId) {
      throw new Meteor.Error(401, "Not logged in");
    }

    if (await Flags.activeAsync("disable.webrtc")) {
      throw new Meteor.Error(403, "WebRTC disabled");
    }

    const transport = await Transports.findOneAsync(transportId);
    if (!transport) {
      throw new Meteor.Error(404, "Transport not found");
    }

    if (transport.createdBy !== this.userId) {
      throw new Meteor.Error(403, "Not allowed");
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
