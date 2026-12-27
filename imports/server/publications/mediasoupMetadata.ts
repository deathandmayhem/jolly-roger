import CallHistories from "../../lib/models/mediasoup/CallHistories";
import Peers from "../../lib/models/mediasoup/Peers";
import mediasoupMetadata from "../../lib/publications/mediasoupMetadata";
import { huntMember } from "../access";
import definePublication from "./definePublication";

definePublication(mediasoupMetadata, {
  access: huntMember,
  run({ huntId: hunt, callId: call }) {
    return [Peers.find({ hunt, call }), CallHistories.find({ hunt, call })];
  },
});
