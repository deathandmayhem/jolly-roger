import { Accounts } from "meteor/accounts-base";
import profileFields from "./profileFields";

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
