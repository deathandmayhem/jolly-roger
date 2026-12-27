import { Accounts } from "meteor/accounts-base";
import { Meteor } from "meteor/meteor";
import Logger from "../../Logger";
import MeteorUsers from "../../lib/models/MeteorUsers";
import addUserAccountEmail from "../../methods/addUserAccountEmail";
import { loggedIn } from "../access";
import checkVerificationEmailCooldown from "../checkVerificationEmailCooldown";
import defineMethod from "./defineMethod";

defineMethod(addUserAccountEmail, {
  access: loggedIn,
  async run({ email }, { user }) {
    await checkVerificationEmailCooldown(user._id);

    // There's a TOCTOU failure here if the email gets added to another account
    // between this check and the Accounts.addEmailAsync call, but that just
    // means we'll show a less-good error message.
    const existingUser = await MeteorUsers.findOneAsync(
      { "emails.address": email },
      { projection: { _id: 1 } },
    );
    if (existingUser && existingUser._id !== user._id) {
      throw new Meteor.Error(
        409,
        "That email address is already associated with another account. If you'd like to merge the accounts, contact an admin.",
      );
    }

    Logger.info("Adding email to user account", {
      user: user._id,
      email,
    });
    await Accounts.addEmailAsync(user._id, email);
    await Accounts.sendVerificationEmail(user._id, email);
  },
});
