import { Meteor } from "meteor/meteor";
import Flags from "../../Flags";
import Logger from "../../Logger";
import MeteorUsers from "../../lib/models/MeteorUsers";
import Peers from "../../lib/models/mediasoup/Peers";
import Rooms from "../../lib/models/mediasoup/Rooms";
import Routers from "../../lib/models/mediasoup/Routers";
import { userMayJoinCallsForHunt } from "../../lib/permission_stubs";
import mediasoupJoin from "../../lib/publications/mediasoupJoin";
import recordCallPresence from "../recordCallPresence";
import serverId from "../serverId";
import withLock from "../withLock";
import definePublication from "./definePublication";

definePublication(mediasoupJoin, {
  async run({ huntId: hunt, callId: call, tabId: tab }) {
    if (!this.userId) {
      throw new Meteor.Error(401, "Not logged in");
    }
    const userId = this.userId;

    if (
      !userMayJoinCallsForHunt(
        await MeteorUsers.findOneAsync(this.userId),
        hunt,
      )
    ) {
      throw new Meteor.Error(403, "Not a member of this hunt");
    }

    if (await Flags.activeAsync("disable.webrtc")) {
      throw new Meteor.Error(403, "WebRTC disabled");
    }

    let peerId: string;
    // A room should exist only while it has peers. mediasoupCleanup.ts maintains
    // the same invariant when a server dies, so keep the two in sync.
    await withLock(`mediasoup:room:${call}`, async () => {
      if (!(await Rooms.findOneAsync({ call }))) {
        await Rooms.insertAsync({
          hunt,
          call,
          routedServer: serverId,
        });
      }

      // Before trying to join the room, remove any existing peer record from the
      // same tab.
      //
      // This shouldn't happen most of the time, but can happen if the server
      // crashes or the client gets disconnected and reconnects (possibly to a
      // different server) before the server that served the client's previous
      // session notices.
      //
      // In the event we see such a record in the DB, we can safely remove it. Since
      // the tabId alone should not get reissued by different clients, we can be
      // sure that the client no longer trusts that the previous `call.join` is
      // active, and we can just take this as a signal to hasten that cleanup.
      // If the room is not yet created, create it.
      const maybeOldPeer = await Peers.findOneAsync({ hunt, call, tab });
      if (maybeOldPeer) {
        Logger.verbose("Removing peer with same hunt/call/tab", {
          peer: maybeOldPeer._id,
        });
        await Peers.removeAsync({
          _id: maybeOldPeer._id,
          hunt,
          call,
          tab,
        });
      }

      const peerCount = await Peers.find({ hunt, call }).countAsync();
      // If we are a new joiner and would be the 8th (or more) peer, join the
      // call starting out muted, because large calls can get noisy.
      // In local development, make this just 3 because it's annoying to open that many browser tabs.
      const crowdSize = Meteor.isDevelopment ? 3 : 8;
      let initialPeerState: "active" | "muted" | "deafened" =
        peerCount + 1 >= crowdSize ? "muted" : "active";
      // But if we were previously in call, just restore whatever the previous
      // mute state was.
      if (maybeOldPeer) {
        let oldPeerState;
        if (maybeOldPeer.deafened) {
          oldPeerState = "deafened" as const;
        } else if (maybeOldPeer.muted) {
          oldPeerState = "muted" as const;
        } else {
          oldPeerState = "active" as const;
        }
        initialPeerState = oldPeerState;
      }

      peerId = await Peers.insertAsync({
        createdServer: serverId,
        hunt,
        call,
        tab,
        initialPeerState,
        remoteMutedBy: undefined,
        muted: initialPeerState !== "active",
        deafened: initialPeerState === "deafened",
      });

      Logger.info("Peer joined call", {
        peer: peerId,
        call,
        createdBy: this.userId,
        state: initialPeerState,
      });
    });

    this.onStop(async () => {
      Logger.info("Peer left call", {
        peer: peerId,
        call,
      });

      await withLock(`mediasoup:room:${call}`, async () => {
        await Peers.removeAsync(peerId);

        // If the room is empty, remove it.
        if (!(await Peers.findOneAsync({ call }))) {
          await Rooms.removeAsync({ call });
        }
      });
    });

    // Record presence immediately so that tracking updates before the periodic
    // sweep (mediasoup.ts) next runs
    try {
      await recordCallPresence({ hunt, call, user: userId });
    } catch (error) {
      Logger.error("mediasoup recordCallPresence failed", { error, call });
    }

    return [Rooms.find({ call }), Routers.find({ call }), Peers.find({ call })];
  },
});
