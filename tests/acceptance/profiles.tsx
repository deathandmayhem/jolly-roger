import { promisify } from "node:util";
import { Meteor } from "meteor/meteor";
import { assert } from "chai";
import z from "zod";
import Hunts from "../../imports/lib/models/Hunts";
import MeteorUsers from "../../imports/lib/models/MeteorUsers";
import {
  huntsUserIsOperatorFor,
  addUserToRole as serverAddUserToRole,
} from "../../imports/lib/permission_stubs";
import allProfiles from "../../imports/lib/publications/allProfiles";
import avatars from "../../imports/lib/publications/avatars";
import displayNames from "../../imports/lib/publications/displayNames";
import huntRoles from "../../imports/lib/publications/huntRoles";
import TypedMethod from "../../imports/methods/TypedMethod";
import createUserForTest from "../lib/createUserForTest";
import resetDatabase from "../lib/resetDatabase";
import { stabilize } from "./lib";

// To make these tests easier to setup, use these methods to punch through most
// of our normal permissions. They don't even require that you be logged in.
const addUserToRole = new TypedMethod(
  "test.methods.profiles.addUserToRole",
  z.tuple([
    z.strictObject({ userId: z.string(), scope: z.string(), role: z.string() }),
  ]),
  z.void(),
);
const createHunt = new TypedMethod(
  "test.methods.profiles.createHunt",
  z.tuple([z.strictObject({ name: z.string() })]),
  z.string(),
);
const joinHunt = new TypedMethod(
  "test.methods.profiles.joinHunt",
  z.tuple([z.strictObject({ huntId: z.string(), userId: z.string() })]),
  z.void(),
);
const setUserCustomAvatar = new TypedMethod(
  "test.methods.profiles.setUserCustomAvatar",
  z.tuple([z.strictObject({ userId: z.string(), customAvatar: z.string() })]),
  z.void(),
);

if (Meteor.isServer) {
  const { anyone }: typeof import("../../imports/server/access") =
    require("../../imports/server/access");
  const defineMethod: typeof import("../../imports/server/methods/defineMethod").default =
    require("../../imports/server/methods/defineMethod").default;

  defineMethod(addUserToRole, {
    access: anyone,
    async run({ userId, scope, role }) {
      if (!Meteor.isAppTest) {
        throw new Meteor.Error(500, "This code must not run in production");
      }

      await serverAddUserToRole(userId, scope, role);
    },
  });

  defineMethod(createHunt, {
    access: anyone,
    async run({ name }) {
      if (!Meteor.isAppTest) {
        throw new Meteor.Error(500, "This code must not run in production");
      }

      // Just pick a random creator
      const u = await Meteor.users.findOneAsync();
      if (!u) {
        throw new Meteor.Error(500, "No users found");
      }

      return Hunts.insertAsync({ name, hasGuessQueue: true, createdBy: u._id });
    },
  });

  defineMethod(joinHunt, {
    access: anyone,
    async run({ huntId, userId }) {
      await MeteorUsers.updateAsync(userId, {
        $addToSet: { hunts: { $each: [huntId] } },
      });
    },
  });

  defineMethod(setUserCustomAvatar, {
    access: anyone,
    async run({ userId, customAvatar }) {
      if (!Meteor.isAppTest) {
        throw new Meteor.Error(500, "This code must not run in production");
      }

      await MeteorUsers.updateAsync(userId, { $set: { customAvatar } });
    },
  });
}

if (Meteor.isClient) {
  const typedSubscribe = require("../../imports/client/typedSubscribe")
    .default as typeof import("../../imports/client/typedSubscribe").default;

  describe("user profile publishes", function () {
    describe("displayNames", function () {
      it("behaves correctly", async function () {
        await resetDatabase("user profile publishes displayNames");

        const userId: string = await createUserForTest({
          email: "jolly-roger@deathandmayhem.com",
          password: "password",
          displayName: "U1",
        });
        const sameHuntUserId: string = await createUserForTest({
          email: "jolly-roger+same-hunt@deathandmayhem.com",
          password: "password",
          displayName: "U2",
        });
        const differentHuntUserId: string = await createUserForTest({
          email: "jolly-roger+different-hunt@deathandmayhem.com",
          password: "password",
          displayName: "U3",
        });

        const huntId: string = await createHunt.callPromise({
          name: "Test Hunt",
        });
        const otherHuntId: string = await createHunt.callPromise({
          name: "Other Hunt",
        });

        await joinHunt.callPromise({ huntId, userId });
        await joinHunt.callPromise({ huntId, userId: sameHuntUserId });
        await joinHunt.callPromise({
          huntId: otherHuntId,
          userId: differentHuntUserId,
        });

        await promisify(Meteor.loginWithPassword)(
          "jolly-roger@deathandmayhem.com",
          "password",
        );

        let huntSub = await typedSubscribe.async(displayNames, { huntId });

        assert.sameMembers(
          await MeteorUsers.find(
            {},
            { projection: { displayName: 1 } },
          ).mapAsync((u) => u.displayName),
          ["U1", "U2"],
          "Should only show users in the same hunt",
        );

        huntSub.stop();
        await stabilize();
        huntSub = await typedSubscribe.async(displayNames, {
          huntId: otherHuntId,
        });

        assert.sameMembers(
          await MeteorUsers.find(
            {},
            { projection: { displayName: 1 } },
          ).mapAsync((u) => u.displayName),
          ["U1"],
          "Should not show users in the other hunt when not a member",
        );

        await joinHunt.callPromise({ huntId: otherHuntId, userId });
        await stabilize();

        assert.sameMembers(
          await MeteorUsers.find(
            {},
            { projection: { displayName: 1 } },
          ).mapAsync((u) => u.displayName),
          ["U1", "U3"],
          "Should update when hunt membership changes",
        );
      });
    });

    describe("avatars", function () {
      it("publishes customAvatar correctly", async function () {
        await resetDatabase("user profile publishes avatars");

        const userId: string = await createUserForTest({
          email: "jolly-roger@deathandmayhem.com",
          password: "password",
          displayName: "U1",
        });
        const sameHuntUserId: string = await createUserForTest({
          email: "jolly-roger+same-hunt@deathandmayhem.com",
          password: "password",
          displayName: "U2",
        });
        const differentHuntUserId: string = await createUserForTest({
          email: "jolly-roger+different-hunt@deathandmayhem.com",
          password: "password",
          displayName: "U3",
        });

        const avatarHash1 = `${"1".repeat(64)}.jpeg`;
        const avatarHash2 = `${"2".repeat(64)}.jpeg`;
        const avatarHash3 = `${"3".repeat(64)}.jpeg`;

        await setUserCustomAvatar.callPromise({
          userId,
          customAvatar: avatarHash1,
        });
        await setUserCustomAvatar.callPromise({
          userId: sameHuntUserId,
          customAvatar: avatarHash2,
        });
        await setUserCustomAvatar.callPromise({
          userId: differentHuntUserId,
          customAvatar: avatarHash3,
        });

        const huntId: string = await createHunt.callPromise({
          name: "Test Hunt",
        });
        const otherHuntId: string = await createHunt.callPromise({
          name: "Other Hunt",
        });

        await joinHunt.callPromise({ huntId, userId });
        await joinHunt.callPromise({ huntId, userId: sameHuntUserId });
        await joinHunt.callPromise({
          huntId: otherHuntId,
          userId: differentHuntUserId,
        });

        await promisify(Meteor.loginWithPassword)(
          "jolly-roger@deathandmayhem.com",
          "password",
        );

        let huntSub = await typedSubscribe.async(avatars, { huntId });

        assert.sameMembers(
          (
            await MeteorUsers.find(
              {},
              { projection: { customAvatar: 1 } },
            ).fetchAsync()
          )
            .map((u) => u.customAvatar)
            .filter(Boolean),
          [avatarHash1, avatarHash2],
          "Should publish customAvatar for users in the same hunt",
        );

        huntSub.stop();
        await stabilize();
        huntSub = await typedSubscribe.async(avatars, { huntId: otherHuntId });

        assert.sameMembers(
          (
            await MeteorUsers.find(
              {},
              { projection: { customAvatar: 1 } },
            ).fetchAsync()
          )
            .map((u) => u.customAvatar)
            .filter(Boolean),
          [avatarHash1],
          "Should not show avatars of users in other hunt when not a member",
        );

        await joinHunt.callPromise({ huntId: otherHuntId, userId });
        await stabilize();

        assert.sameMembers(
          (
            await MeteorUsers.find(
              {},
              { projection: { customAvatar: 1 } },
            ).fetchAsync()
          )
            .map((u) => u.customAvatar)
            .filter(Boolean),
          [avatarHash1, avatarHash3],
          "Should update when hunt membership changes",
        );
      });
    });

    describe("allProfiles", function () {
      it("behaves correctly", async function () {
        await resetDatabase("user profile publishes allProfiles");

        const userId: string = await createUserForTest({
          email: "jolly-roger@deathandmayhem.com",
          password: "password",
          displayName: "U1",
        });
        const sameHuntUserId: string = await createUserForTest({
          email: "jolly-roger+same-hunt@deathandmayhem.com",
          password: "password",
          displayName: "U2",
        });
        const differentHuntUserId: string = await createUserForTest({
          email: "jolly-roger+different-hunt@deathandmayhem.com",
          password: "password",
          displayName: "U3",
        });

        const huntId: string = await createHunt.callPromise({
          name: "Test Hunt",
        });
        const otherHuntId: string = await createHunt.callPromise({
          name: "Other Hunt",
        });

        await joinHunt.callPromise({ huntId, userId });
        await joinHunt.callPromise({ huntId, userId: sameHuntUserId });
        await joinHunt.callPromise({
          huntId: otherHuntId,
          userId: sameHuntUserId,
        });
        await joinHunt.callPromise({
          huntId: otherHuntId,
          userId: differentHuntUserId,
        });

        await promisify(Meteor.loginWithPassword)(
          "jolly-roger@deathandmayhem.com",
          "password",
        );

        await typedSubscribe.async(allProfiles);

        let u3 = await MeteorUsers.findOneAsync(differentHuntUserId);
        assert.isUndefined(
          u3,
          "Should not show users in the other hunt when not a member",
        );

        let u2 = await MeteorUsers.findOneAsync(sameHuntUserId);
        assert.isDefined(u2, "Should show users in the same hunt");
        assert.sameMembers(
          u2.hunts!,
          [huntId],
          "Should not show membership in other hunts even if user is visible",
        );

        await joinHunt.callPromise({ huntId: otherHuntId, userId });
        await stabilize();

        u2 = await MeteorUsers.findOneAsync(sameHuntUserId);
        assert.sameMembers(
          u2!.hunts!,
          [huntId, otherHuntId],
          "Should update when hunt membership changes",
        );
        u3 = await MeteorUsers.findOneAsync(differentHuntUserId);
        assert.isDefined(
          u3,
          "Should show users in the other hunt when a member",
        );
      });
    });

    describe("huntRoles", function () {
      it("behaves correctly", async function () {
        await resetDatabase("user profile publishes huntRoles");

        const userId: string = await createUserForTest({
          email: "jolly-roger@deathandmayhem.com",
          password: "password",
          displayName: "U1",
        });
        const sameHuntUserId: string = await createUserForTest({
          email: "jolly-roger+same-hunt@deathandmayhem.com",
          password: "password",
          displayName: "U2",
        });
        const differentHuntUserId: string = await createUserForTest({
          email: "jolly-roger+different-hunt@deathandmayhem.com",
          password: "password",
          displayName: "U3",
        });
        const outsideHuntUserId: string = await createUserForTest({
          email: "jolly-roger+outside-hunt@deathandmayhem.com",
          password: "password",
          displayName: "U4",
        });

        const huntId: string = await createHunt.callPromise({
          name: "Test Hunt",
        });
        const otherHuntId: string = await createHunt.callPromise({
          name: "Other Hunt",
        });
        const outsideHuntId: string = await createHunt.callPromise({
          name: "Outside Hunt",
        });

        // userId is an operator in huntId, a plain member of otherHuntId, and
        // not a member of outsideHuntId.
        await joinHunt.callPromise({ huntId, userId });
        await joinHunt.callPromise({ huntId: otherHuntId, userId });
        await joinHunt.callPromise({ huntId, userId: sameHuntUserId });
        await joinHunt.callPromise({
          huntId: otherHuntId,
          userId: differentHuntUserId,
        });
        await joinHunt.callPromise({
          huntId: outsideHuntId,
          userId: outsideHuntUserId,
        });

        await addUserToRole.callPromise({
          userId,
          scope: huntId,
          role: "operator",
        });
        await addUserToRole.callPromise({
          userId: sameHuntUserId,
          scope: huntId,
          role: "operator",
        });
        await addUserToRole.callPromise({
          userId: differentHuntUserId,
          scope: otherHuntId,
          role: "operator",
        });
        await addUserToRole.callPromise({
          userId: outsideHuntUserId,
          scope: outsideHuntId,
          role: "operator",
        });

        await promisify(Meteor.loginWithPassword)(
          "jolly-roger@deathandmayhem.com",
          "password",
        );
        await typedSubscribe.async(huntRoles, { huntId });
        await typedSubscribe.async(huntRoles, { huntId: otherHuntId });
        await typedSubscribe.async(huntRoles, { huntId: outsideHuntId });

        const userIsOperatorForAnyHunt = (u: Meteor.User) =>
          huntsUserIsOperatorFor(u).size > 0;
        let operators = (await MeteorUsers.find().fetchAsync()).filter(
          userIsOperatorForAnyHunt,
        );
        assert.sameMembers(
          operators.map((u) => u._id),
          [userId, sameHuntUserId, differentHuntUserId],
          "Should show roles in every hunt you're a member of, and only those",
        );

        await joinHunt.callPromise({ huntId: outsideHuntId, userId });
        await stabilize();

        operators = (await MeteorUsers.find().fetchAsync()).filter(
          userIsOperatorForAnyHunt,
        );
        assert.sameMembers(
          operators.map((u) => u._id),
          [userId, sameHuntUserId, differentHuntUserId, outsideHuntUserId],
          "Should update when hunt membership changes",
        );
      });
    });
  });
}
