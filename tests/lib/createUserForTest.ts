import { Accounts } from "meteor/accounts-base";
import { Meteor } from "meteor/meteor";
import z from "zod";
import MeteorUsers from "../../imports/lib/models/MeteorUsers";
import TypedMethod from "../../imports/methods/TypedMethod";

const CreateUserForTestArgs = z.strictObject({
  email: z.string(),
  password: z.string(),
  displayName: z.string().optional(),
  hunts: z.string().array().optional(),
});

const createUserForTestMethod = new TypedMethod(
  "test.methods.createUserForTest",
  z.tuple([CreateUserForTestArgs]),
  z.string(),
);

if (Meteor.isServer) {
  const { anyone }: typeof import("../../imports/server/access") =
    require("../../imports/server/access");
  const defineMethod: typeof import("../../imports/server/methods/defineMethod").default =
    require("../../imports/server/methods/defineMethod").default;

  defineMethod(createUserForTestMethod, {
    access: anyone,
    async run({ email, password, displayName, hunts }) {
      if (!Meteor.isAppTest) {
        throw new Meteor.Error(500, "This code must not run in production");
      }
      const userId = await Accounts.createUserAsync({ email, password });
      if (displayName !== undefined || hunts !== undefined) {
        await MeteorUsers.updateAsync(userId, {
          $set: {
            ...(displayName !== undefined && { displayName }),
            ...(hunts !== undefined && { hunts }),
          },
        });
      }
      return userId;
    },
  });
}

// Creates a user directly, bypassing invitations and signup, and returns its ID.
export default function createUserForTest(
  args: z.input<typeof CreateUserForTestArgs>,
): Promise<string> {
  return createUserForTestMethod.callPromise(args);
}
