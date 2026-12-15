import { promisify } from "node:util";
import { Accounts } from "meteor/accounts-base";
import { Meteor } from "meteor/meteor";
import { assert } from "chai";
import z from "zod";
import Hunts from "../../imports/lib/models/Hunts";
import MeteorUsers from "../../imports/lib/models/MeteorUsers";
import { addUserToRole as serverAddUserToRole } from "../../imports/lib/permission_stubs";
import setHuntRole from "../../imports/methods/setHuntRole";
import TypedMethod from "../../imports/methods/TypedMethod";
import resetDatabase from "../lib/resetDatabase";

// Test-only setup methods that bypass our normal permission checks.
const createUser = new TypedMethod(
  "test.methods.huntRoles.createUser",
  z.tuple([z.strictObject({ email: z.string(), password: z.string() })]),
  z.string(),
);
const createHuntWithMembers = new TypedMethod(
  "test.methods.huntRoles.createHuntWithMembers",
  z.tuple([z.strictObject({ memberIds: z.array(z.string()) })]),
  z.string(),
);
const addUserToRole = new TypedMethod(
  "test.methods.huntRoles.addUserToRole",
  z.tuple([
    z.strictObject({ userId: z.string(), scope: z.string(), role: z.string() }),
  ]),
  z.void(),
);
const getHuntRoles = new TypedMethod(
  "test.methods.huntRoles.getHuntRoles",
  z.tuple([z.strictObject({ userId: z.string(), huntId: z.string() })]),
  z.array(z.string()),
);

if (Meteor.isServer) {
  const defineMethod: typeof import("../../imports/server/methods/defineMethod").default =
    require("../../imports/server/methods/defineMethod").default;

  const assertAppTest = () => {
    if (!Meteor.isAppTest) {
      throw new Meteor.Error(500, "This code must not run in production");
    }
  };

  defineMethod(createUser, {
    run({ email, password }) {
      assertAppTest();
      return Accounts.createUserAsync({ email, password });
    },
  });

  defineMethod(createHuntWithMembers, {
    async run({ memberIds }) {
      assertAppTest();
      const huntId = await Hunts.insertAsync({
        name: "Hunt role test hunt",
        hasGuessQueue: true,
        createdBy: memberIds[0]!,
      });
      await MeteorUsers.updateAsync(
        { _id: { $in: memberIds } },
        { $addToSet: { hunts: huntId } },
        { multi: true },
      );
      return huntId;
    },
  });

  defineMethod(addUserToRole, {
    async run({ userId, scope, role }) {
      assertAppTest();
      await serverAddUserToRole(userId, scope, role);
    },
  });

  defineMethod(getHuntRoles, {
    async run({ userId, huntId }) {
      assertAppTest();
      const user = await MeteorUsers.findOneAsync(userId);
      return user?.roles?.[huntId] ?? [];
    },
  });
}

if (Meteor.isClient) {
  const login = (email: string) =>
    promisify(Meteor.loginWithPassword)(email, "password");

  describe("hunt role management", function () {
    let ownerId: string;
    let operatorId: string;
    let memberId: string;
    let outsiderId: string;
    let huntId: string;

    const rolesOf = (userId: string) =>
      getHuntRoles.callPromise({ userId, huntId });

    beforeEach(async function () {
      await resetDatabase("hunt role management");
      ownerId = await createUser.callPromise({
        email: "owner@example.com",
        password: "password",
      });
      operatorId = await createUser.callPromise({
        email: "operator@example.com",
        password: "password",
      });
      memberId = await createUser.callPromise({
        email: "member@example.com",
        password: "password",
      });
      outsiderId = await createUser.callPromise({
        email: "outsider@example.com",
        password: "password",
      });
      huntId = await createHuntWithMembers.callPromise({
        memberIds: [ownerId, operatorId, memberId],
      });
      for (const role of ["hunt_owner", "operator"]) {
        await addUserToRole.callPromise({
          userId: ownerId,
          scope: huntId,
          role,
        });
      }
      await addUserToRole.callPromise({
        userId: operatorId,
        scope: huntId,
        role: "operator",
      });
    });

    it("lets hunt owners set any role", async function () {
      await login("owner@example.com");

      await setHuntRole.callPromise({
        targetUserId: memberId,
        huntId,
        role: "hunt_owner",
      });
      assert.sameMembers(await rolesOf(memberId), ["hunt_owner", "operator"]);

      await setHuntRole.callPromise({
        targetUserId: memberId,
        huntId,
        role: "operator",
      });
      assert.sameMembers(await rolesOf(memberId), ["operator"]);

      await setHuntRole.callPromise({
        targetUserId: memberId,
        huntId,
        role: "member",
      });
      assert.sameMembers(await rolesOf(memberId), []);
    });

    it("lets operators manage operators but not hunt owners", async function () {
      await login("operator@example.com");

      await setHuntRole.callPromise({
        targetUserId: memberId,
        huntId,
        role: "operator",
      });
      assert.sameMembers(await rolesOf(memberId), ["operator"]);

      await setHuntRole.callPromise({
        targetUserId: memberId,
        huntId,
        role: "member",
      });
      assert.sameMembers(await rolesOf(memberId), []);

      await assert.isRejected(
        setHuntRole.callPromise({
          targetUserId: memberId,
          huntId,
          role: "hunt_owner",
        }),
        /may not give this user/,
      );
      await assert.isRejected(
        setHuntRole.callPromise({
          targetUserId: ownerId,
          huntId,
          role: "member",
        }),
        /may not give this user/,
      );
      assert.sameMembers(await rolesOf(ownerId), ["hunt_owner", "operator"]);
    });

    it("does not let members change roles", async function () {
      await login("member@example.com");

      await assert.isRejected(
        setHuntRole.callPromise({
          targetUserId: operatorId,
          huntId,
          role: "member",
        }),
        /may not give this user/,
      );
      assert.sameMembers(await rolesOf(operatorId), ["operator"]);
    });

    it("does not let anyone change their own role", async function () {
      await login("owner@example.com");

      await assert.isRejected(
        setHuntRole.callPromise({
          targetUserId: ownerId,
          huntId,
          role: "member",
        }),
        /Cannot change your own role/,
      );
      assert.sameMembers(await rolesOf(ownerId), ["hunt_owner", "operator"]);
    });

    it("does not give roles to users outside the hunt", async function () {
      await login("owner@example.com");

      await assert.isRejected(
        setHuntRole.callPromise({
          targetUserId: outsiderId,
          huntId,
          role: "operator",
        }),
        /may not give this user/,
      );
      assert.sameMembers(await rolesOf(outsiderId), []);
    });
  });
}
