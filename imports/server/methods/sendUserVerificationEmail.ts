import { Accounts } from "meteor/accounts-base";
import Logger from "../../Logger";
import sendUserVerificationEmail from "../../methods/sendUserVerificationEmail";
import { loggedIn } from "../access";
import checkVerificationEmailCooldown from "../checkVerificationEmailCooldown";
import defineMethod from "./defineMethod";

defineMethod(sendUserVerificationEmail, {
  access: loggedIn,
  async run({ email }, { user }) {
    await checkVerificationEmailCooldown(user._id);

    Logger.info("Sending verification email", {
      user: user._id,
      email,
    });
    await Accounts.sendVerificationEmail(user._id, email);
  },
});
