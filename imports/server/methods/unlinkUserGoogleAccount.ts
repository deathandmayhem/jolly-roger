import MeteorUsers from "../../lib/models/MeteorUsers";
import unlinkUserGoogleAccount from "../../methods/unlinkUserGoogleAccount";
import { loggedIn } from "../access";
import defineMethod from "./defineMethod";

defineMethod(unlinkUserGoogleAccount, {
  access: loggedIn,
  async run({ user }) {
    await MeteorUsers.updateAsync(user._id, {
      $unset: {
        googleAccount: 1,
        googleAccountId: 1,
      },
    });
  },
});
