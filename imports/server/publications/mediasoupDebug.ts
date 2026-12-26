import { Meteor } from "meteor/meteor";
import MeteorUsers from "../../lib/models/MeteorUsers";
import CallHistories from "../../lib/models/mediasoup/CallHistories";
import ConnectAcks from "../../lib/models/mediasoup/ConnectAcks";
import ConnectRequests from "../../lib/models/mediasoup/ConnectRequests";
import ConsumerAcks from "../../lib/models/mediasoup/ConsumerAcks";
import Consumers from "../../lib/models/mediasoup/Consumers";
import PeerRemoteMutes from "../../lib/models/mediasoup/PeerRemoteMutes";
import Peers from "../../lib/models/mediasoup/Peers";
import ProducerClients from "../../lib/models/mediasoup/ProducerClients";
import ProducerServers from "../../lib/models/mediasoup/ProducerServers";
import Rooms from "../../lib/models/mediasoup/Rooms";
import Routers from "../../lib/models/mediasoup/Routers";
import TransportRequests from "../../lib/models/mediasoup/TransportRequests";
import TransportStates from "../../lib/models/mediasoup/TransportStates";
import Transports from "../../lib/models/mediasoup/Transports";
import Puzzles from "../../lib/models/Puzzles";
import Servers from "../../lib/models/Servers";
import { checkAdmin } from "../../lib/permission_stubs";
import mediasoupDebug from "../../lib/publications/mediasoupDebug";
import definePublication from "./definePublication";

definePublication(mediasoupDebug, {
  async run() {
    if (!this.userId) {
      throw new Meteor.Error(401, "Not logged in");
    }

    checkAdmin(await MeteorUsers.findOneAsync(this.userId));

    return [
      MeteorUsers.find(
        {},
        { projection: { displayName: 1, discordAccount: 1 } },
      ),
      Puzzles.find(),
      Servers.find(),
      CallHistories.find(),
      Peers.find(),
      Rooms.find(),
      Routers.find(),
      TransportRequests.find(),
      Transports.find(),
      TransportStates.find(),
      ConnectRequests.find(),
      ConnectAcks.find(),
      ProducerClients.find(),
      ProducerServers.find(),
      Consumers.find(),
      ConsumerAcks.find(),
      PeerRemoteMutes.find(),
    ];
  },
});
