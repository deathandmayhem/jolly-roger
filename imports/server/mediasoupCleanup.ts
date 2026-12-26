import Peers from "../lib/models/mediasoup/Peers";
import Rooms from "../lib/models/mediasoup/Rooms";
import { registerPeriodicCleanupHook } from "./garbage-collection";
import ignoringDuplicateKeyErrors from "./ignoringDuplicateKeyErrors";
import serverId from "./serverId";
import withLock from "./withLock";

registerPeriodicCleanupHook(async (deadServer) => {
  await Peers.removeAsync({ createdServer: deadServer });

  // Deleting a room creates a potential inconsistency, since we might still
  // have peers on other servers. Therefore, take out a lock to make sure we
  // see a consistent view (and everyone else does too), then check if there
  // are still peers joined to this room
  //
  // publications/mediasoupJoin.ts creates and removes rooms under the same lock
  // as peers come and go, so keep the two in sync.
  for await (const room of Rooms.find({ routedServer: deadServer })) {
    await withLock(`mediasoup:room:${room.call}`, async () => {
      const removed = !!(await Rooms.removeAsync(room._id));
      if (!removed) {
        return;
      }

      const peer = await Peers.findOneAsync({ call: room.call });
      if (peer) {
        await ignoringDuplicateKeyErrors(async () => {
          await Rooms.insertAsync({
            hunt: room.hunt,
            call: room.call,
            routedServer: serverId,
            createdBy: peer.createdBy,
          });
        });
      }
    });
  }
});
