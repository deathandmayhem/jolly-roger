import { Meteor } from "meteor/meteor";
import Hunts from "../../lib/models/Hunts";
import InvitationCodes from "../../lib/models/InvitationCodes";
import { primaryEmail } from "../../lib/models/User";
import acceptHuntInvitationCode from "../../methods/acceptHuntInvitationCode";
import { loggedIn } from "../access";
import addUserToHunt from "../addUserToHunt";
import defineMethod from "./defineMethod";

defineMethod(acceptHuntInvitationCode, {
  async access(maybeUser, { invitationCode, email }) {
    // Note: this method can be called either by a logged-in user without the `email` arg,
    // or by a logged-out user to use the invitation code to send themselves an invite via email.
    const invitation = await InvitationCodes.findOneAsync({
      code: invitationCode,
    });
    if (!invitation) {
      throw new Meteor.Error(404, "Invalid invitation code");
    }

    const hunt = await Hunts.findOneAsync({
      _id: invitation.hunt,
    });
    if (!hunt) {
      throw new Meteor.Error(404, "Hunt does not exist for invitation");
    }

    if (!email) {
      loggedIn(maybeUser);
    }
    return { user: maybeUser, invitation, hunt };
  },
  async run({ email }, { user, invitation, hunt }): Promise<string> {
    if (!email) {
      // User is logged in and accepting the invitation for themself.
      const emailForExistingUser = user ? primaryEmail(user) : undefined;
      if (!user || !emailForExistingUser) {
        throw new Meteor.Error(500, "No email found for current user");
      }

      await addUserToHunt({
        hunt,
        email: emailForExistingUser,
        invitedBy: user._id,
      });
    } else {
      // If user is specifying an email, they are trying to redeem the invitation code to create a user with that email.
      await addUserToHunt({
        hunt,
        email,
        invitedBy: invitation.createdBy,
      });
    }

    return hunt._id;
  },
});
