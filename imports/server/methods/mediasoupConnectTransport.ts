import { Meteor } from "meteor/meteor";
import Flags from "../../Flags";
import ConnectRequests from "../../lib/models/mediasoup/ConnectRequests";
import mediasoupConnectTransport from "../../methods/mediasoupConnectTransport";
import { ownTransport } from "../access";
import serverId from "../serverId";
import defineMethod from "./defineMethod";

defineMethod(mediasoupConnectTransport, {
  access: ownTransport,
  async run({ dtlsParameters }, { transport }) {
    if (await Flags.activeAsync("disable.webrtc")) {
      throw new Meteor.Error(403, "WebRTC disabled");
    }

    await ConnectRequests.insertAsync({
      createdServer: serverId,
      routedServer: transport.createdServer,
      call: transport.call,
      peer: transport.peer,
      transportRequest: transport.transportRequest,
      direction: transport.direction,
      transport: transport._id,
      dtlsParameters,
    });
  },
});
