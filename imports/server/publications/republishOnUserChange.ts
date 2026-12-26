import type { Subscription } from "meteor/meteor";
import { Meteor } from "meteor/meteor";
import type { Mongo } from "meteor/mongo";
import Logger from "../../Logger";
import MeteorUsers from "../../lib/models/MeteorUsers";
import type { SubSubscription } from "../PublicationMerger";
import PublicationMerger from "../PublicationMerger";
import publishCursor from "./publishCursor";

// Publishes the cursor from `makeCursor`, rebuilding it whenever any of the
// subscribing user's `fields` change. The callbacks only see those fields, so
// they can't depend on anything that wouldn't trigger a republish.
const republishOnUserChange = async <K extends keyof Meteor.User>(
  sub: Subscription,
  fields: readonly K[],
  makeCursor: (
    user: Pick<Meteor.User, "_id" | K>,
  ) =>
    | Mongo.Cursor<Meteor.User>
    | undefined
    | Promise<Mongo.Cursor<Meteor.User> | undefined>,
  makeTransform?: (
    user: Pick<Meteor.User, "_id" | K>,
  ) => undefined | ((u: Partial<Meteor.User>) => Partial<Meteor.User>),
) => {
  const userId = sub.userId;
  if (!userId) {
    sub.ready();
    return;
  }
  const projection = Object.fromEntries(fields.map((f) => [f, 1]));
  const u = await MeteorUsers.findOneAsync(userId, { projection });
  if (!u) {
    sub.ready();
    return;
  }

  const merger = new PublicationMerger(sub);
  const cursor = await makeCursor(u);
  let currentSub: SubSubscription | undefined;
  if (cursor) {
    currentSub = merger.newSub();
    await publishCursor(
      currentSub,
      Meteor.users._name,
      cursor,
      makeTransform?.(u),
    );
  }
  const watch = await MeteorUsers.find(userId, {
    projection,
  }).observeAsync({
    changed: (doc) => {
      (async () => {
        const newCursor = await makeCursor(doc);
        let newSub;
        if (newCursor) {
          newSub = merger.newSub();
          await publishCursor(
            newSub,
            Meteor.users._name,
            newCursor,
            makeTransform?.(doc),
          );
        }
        if (currentSub) {
          merger.removeSub(currentSub);
        }
        currentSub = newSub;
      })().catch((error) => {
        Logger.error("Error republishing on user change", {
          error,
          user: userId,
        });
        sub.error(error);
      });
    },
  });

  sub.onStop(() => watch.stop());
  sub.ready();
};

export default republishOnUserChange;
