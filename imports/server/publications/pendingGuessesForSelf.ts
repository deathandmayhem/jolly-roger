import Logger from "../../Logger";
import type { GuessType } from "../../lib/models/Guesses";
import Guesses from "../../lib/models/Guesses";
import Hunts from "../../lib/models/Hunts";
import MeteorUsers from "../../lib/models/MeteorUsers";
import Puzzles from "../../lib/models/Puzzles";
import pendingGuessesForSelf from "../../lib/publications/pendingGuessesForSelf";
import { loggedIn } from "../access";
import type { SubSubscription } from "../PublicationMerger";
import PublicationMerger from "../PublicationMerger";
import type { PublishSpec } from "../publishJoinedQuery";
import publishJoinedQuery from "../publishJoinedQuery";
import definePublication from "./definePublication";

const LINGER_TIME = 5000;

// Publishes pending guesses for every hunt the user is a member of, regardless
// of whether they may operate the guess queue, so that anyone can opt in to
// following it. The client decides which of these to show.

definePublication(pendingGuessesForSelf, {
  access: loggedIn,
  async run({ user }) {
    const huntGuessWatchers: Map<string, SubSubscription> = new Map();

    const merger = new PublicationMerger(this);

    const huntGuessSpec: PublishSpec<GuessType> = {
      model: Guesses,
      foreignKeys: [
        {
          field: "hunt",
          join: { model: Hunts },
        },
        {
          field: "puzzle",
          join: { model: Puzzles },
        },
        {
          field: "createdBy",
          join: {
            model: MeteorUsers,
            projection: { displayName: 1 },
          },
        },
      ],
      // top-level Guess object and its referents should linger so we can
      // display it in the guess queue briefly after processing for continuity
      lingerTime: LINGER_TIME,
    };

    const refreshObservers = (huntIds: Set<string>) => {
      // Add watchers for any new hunts
      for (const huntId of huntIds) {
        if (!huntGuessWatchers.has(huntId)) {
          const subSubscription = merger.newSub();
          huntGuessWatchers.set(huntId, subSubscription);
          publishJoinedQuery(subSubscription, huntGuessSpec, {
            state: "pending",
            hunt: huntId,
          }).catch((error) => {
            Logger.error(
              "pendingGuessesForSelf: publishJoinedQuery(hunt) failed",
              { error, hunt: huntId },
            );
            this.error(error);
          });
        }
      }

      // And remove watchers for any hunts the user is no longer a member of
      for (const [huntId, subSubscription] of huntGuessWatchers.entries()) {
        if (!huntIds.has(huntId)) {
          merger.removeSub(subSubscription);
          huntGuessWatchers.delete(huntId);
        }
      }
    };

    const userWatch = await MeteorUsers.find(user._id, {
      projection: { hunts: 1 },
    }).observeChangesAsync({
      added: (_id, fields) => {
        refreshObservers(new Set(fields.hunts));
      },
      changed: (_id, fields) => {
        if (!("hunts" in fields)) {
          return;
        }
        refreshObservers(new Set(fields.hunts));
      },
      // assume the user won't be removed
    });

    this.onStop(() => userWatch.stop());
    this.ready();

    return undefined;
  },
});
