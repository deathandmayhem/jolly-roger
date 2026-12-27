import { Meteor } from "meteor/meteor";
import bulkAddHuntUsers from "../../methods/bulkAddHuntUsers";
import { huntAction } from "../access";
import addUserToHunt from "../addUserToHunt";
import defineMethod from "./defineMethod";

defineMethod(bulkAddHuntUsers, {
  access: huntAction("bulkInviteUsers"),
  async run({ emails }, { user, hunt }) {
    const errors: { email: string; error: any }[] = [];
    for (const email of emails) {
      try {
        await addUserToHunt({ hunt, email, invitedBy: user._id });
      } catch (error) {
        errors.push({ email, error });
      }
    }

    if (errors.length > 0) {
      const message = errors
        .map(({ email, error }) => {
          const err = error.sanitizedError ?? error;
          return `${email}: ${err}`;
        })
        .join("\n");
      throw new Meteor.Error(
        500,
        `Failed to send invites for some emails:\n${message}`,
      );
    }
  },
});
