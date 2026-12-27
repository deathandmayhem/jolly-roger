import { Meteor } from "meteor/meteor";
import Logger from "../../Logger";
import MeteorUsers from "../../lib/models/MeteorUsers";
import makeUserEmailPrimary from "../../methods/makeUserEmailPrimary";
import { loggedIn } from "../access";
import defineMethod from "./defineMethod";

defineMethod(makeUserEmailPrimary, {
  access: loggedIn,
  async run({ email }, { user }) {
    Logger.info("Making email primary for user account", {
      user: user._id,
      email,
    });

    if (!user.emails) {
      throw new Meteor.Error(400, "No emails on account");
    }

    const entry = user.emails.find((e) => e.address === email);
    if (!entry) {
      throw new Meteor.Error(400, "Email not found on this account");
    }

    if (!entry.verified) {
      throw new Meteor.Error(400, "Cannot make unverified email primary");
    }

    const reordered = [
      entry,
      ...user.emails.filter((e) => e.address !== email),
    ];

    // Match on the current emails array to detect concurrent modifications
    const result = await MeteorUsers.updateAsync(
      { _id: user._id, emails: user.emails },
      { $set: { emails: reordered } },
    );

    if (result === 0) {
      throw new Meteor.Error(
        409,
        "Emails were modified concurrently, please try again",
      );
    }
  },
});
