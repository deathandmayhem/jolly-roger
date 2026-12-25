import { Accounts } from "meteor/accounts-base";
import type { Subscription } from "meteor/meteor";
import { Meteor } from "meteor/meteor";
import type { Mongo } from "meteor/mongo";
import Logger from "../Logger";
import { GLOBAL_SCOPE } from "../lib/isAdmin";
import MeteorUsers from "../lib/models/MeteorUsers";
import type { ProfileFields } from "../lib/models/User";
import { userHasEffectiveRoleForHunt } from "../lib/permission_stubs";
import avatars from "../lib/publications/avatars";
import displayNames from "../lib/publications/displayNames";
import huntProfiles from "../lib/publications/huntProfiles";
import huntRoles from "../lib/publications/huntRoles";
import profile from "../lib/publications/profile";
import type { SubSubscription } from "./PublicationMerger";
import PublicationMerger from "./PublicationMerger";
import definePublication from "./publications/definePublication";
import publishCursor from "./publications/publishCursor";

const profileFields: Record<ProfileFields, 1> = {
  displayName: 1,
  googleAccount: 1,
  discordAccount: 1,
  phoneNumber: 1,
  dingwords: 1,
  customAvatar: 1,
};

// This overrides the default set of fields that are published to the
// `Meteor.user()` object for the logged-in user.
Accounts.setDefaultPublishFields({
  username: 1,
  emails: 1,
  roles: 1,
  hunts: 1,
  huntTermsAcceptedAt: 1,
  ...profileFields,
});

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

const makeHuntFilterTransform = (
  hunts: string[] = [],
): ((user: Partial<Meteor.User>) => Partial<Meteor.User>) => {
  const huntSet = new Set(hunts);
  return (u) => {
    if (u.hunts) {
      return {
        ...u,
        hunts: u.hunts?.filter((h) => huntSet.has(h)),
      };
    }
    return u;
  };
};

// For privacy, only expose the primary email (emails[0]) to other users.
const filterToPrimaryEmail = (
  u: Partial<Meteor.User>,
): Partial<Meteor.User> => {
  if (u.emails) {
    return { ...u, emails: u.emails.slice(0, 1) };
  }
  return u;
};

definePublication(displayNames, {
  async run({ huntId }) {
    if (!this.userId) {
      return [];
    }

    await republishOnUserChange(this, ["hunts"], (u) => {
      if (!u.hunts?.includes(huntId)) {
        return undefined;
      }

      return MeteorUsers.find(
        { hunts: huntId },
        { projection: { displayName: 1 } },
      );
    });

    return undefined;
  },
});

definePublication(avatars, {
  async run({ huntId }) {
    if (!this.userId) {
      return [];
    }

    await republishOnUserChange(this, ["hunts"], (u) => {
      if (!u.hunts?.includes(huntId)) {
        return undefined;
      }

      return MeteorUsers.find(
        { hunts: huntId },
        { projection: { discordAccount: 1, customAvatar: 1 } },
      );
    });

    return undefined;
  },
});

Meteor.publish("allProfiles", async function () {
  if (!this.userId) {
    return [];
  }

  await republishOnUserChange(
    this,
    ["hunts"],
    (u) => {
      return MeteorUsers.find(
        { hunts: { $in: u.hunts ?? [] } },
        {
          projection: {
            "emails.address": 1,
            hunts: 1,
            ...profileFields,
          },
        },
      );
    },
    (u) => {
      const huntFilter = makeHuntFilterTransform(u.hunts);
      return (published) => filterToPrimaryEmail(huntFilter(published));
    },
  );

  return undefined;
});

definePublication(huntProfiles, {
  async run({ huntId }) {
    if (!this.userId) {
      return [];
    }

    await republishOnUserChange(
      this,
      ["hunts"],
      (u) => {
        if (!u.hunts?.includes(huntId)) {
          return undefined;
        }

        return MeteorUsers.find(
          { hunts: huntId },
          {
            projection: {
              "emails.address": 1,
              hunts: 1,
              ...profileFields,
            },
          },
        );
      },
      (u) => {
        const huntFilter = makeHuntFilterTransform(u.hunts);
        return (published) => filterToPrimaryEmail(huntFilter(published));
      },
    );

    return undefined;
  },
});

definePublication(profile, {
  async run({ userId }) {
    if (!this.userId) {
      return [];
    }

    await republishOnUserChange(
      this,
      ["hunts"],
      (u) => {
        // Profiles are public if you have any hunts in common
        return MeteorUsers.find(
          { _id: userId, hunts: { $in: u.hunts ?? [] } },
          {
            projection: {
              "emails.address": 1,
              hunts: 1,
              ...profileFields,
            },
          },
        );
      },
      (u) => {
        const huntFilter = makeHuntFilterTransform(u.hunts);
        return (published) => filterToPrimaryEmail(huntFilter(published));
      },
    );

    return undefined;
  },
});

definePublication(huntRoles, {
  async run({ huntId }) {
    await republishOnUserChange(this, ["hunts", "roles"], (u) => {
      // Publish roles to all hunt members, so everyone can see who the
      // operators and hunt owners are.
      if (!userHasEffectiveRoleForHunt(u, huntId, "member")) {
        return undefined;
      }

      return MeteorUsers.find(
        { hunts: huntId },
        {
          projection: {
            // Specifying sub-fields here is allowed, but will conflict with any other
            // concurrent publications for the same top-level field (roles). This
            // should be fine so long as we don't try to subscribe to huntRoles for
            // multiple hunts simultaneously.
            [`roles.${GLOBAL_SCOPE}`]: 1,
            [`roles.${huntId}`]: 1,
          },
        },
      );
    });
  },
});
