import { Meteor } from "meteor/meteor";
import Flags from "../../Flags";
import ConsumerAcks from "../../lib/models/mediasoup/ConsumerAcks";
import Consumers from "../../lib/models/mediasoup/Consumers";
import mediasoupAckConsumer from "../../methods/mediasoupAckConsumer";
import { loggedIn } from "../access";
import serverId from "../serverId";
import defineMethod from "./defineMethod";

defineMethod(mediasoupAckConsumer, {
  async access(maybeUser, { consumerId }) {
    const { user } = loggedIn(maybeUser);
    const consumer = await Consumers.findOneAsync(consumerId);
    if (!consumer) {
      throw new Meteor.Error(404, "Consumer not found");
    }
    if (consumer.createdBy !== user._id) {
      throw new Meteor.Error(403, "Not allowed");
    }
    return { user, consumer };
  },
  async run(_args, { consumer }) {
    if (await Flags.activeAsync("disable.webrtc")) {
      throw new Meteor.Error(403, "WebRTC disabled");
    }

    await ConsumerAcks.insertAsync({
      createdServer: serverId,
      routedServer: consumer.createdServer,
      call: consumer.call,
      peer: consumer.peer,
      transportRequest: consumer.transportRequest,
      consumer: consumer._id,
      producerId: consumer.producerId,
    });
  },
});
