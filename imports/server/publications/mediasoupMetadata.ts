import CallHistories from "../../lib/models/mediasoup/CallHistories";
import Peers from "../../lib/models/mediasoup/Peers";
import mediasoupMetadata from "../../lib/publications/mediasoupMetadata";
import { puzzleMemberAllowingDeleted } from "../access";
import definePublication from "./definePublication";

definePublication(mediasoupMetadata, {
  access: (user, { callId }) =>
    puzzleMemberAllowingDeleted(user, { puzzleId: callId }),
  run({ callId: call }, { puzzle }) {
    const { hunt } = puzzle;
    return [Peers.find({ hunt, call }), CallHistories.find({ hunt, call })];
  },
});
