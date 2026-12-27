import MeteorUsers from "../../lib/models/MeteorUsers";
import acceptUserHuntTerms from "../../methods/acceptUserHuntTerms";
import { loggedIn } from "../access";
import defineMethod from "./defineMethod";

defineMethod(acceptUserHuntTerms, {
  access: loggedIn,
  async run({ huntId }, { user }) {
    await MeteorUsers.updateAsync(user._id, {
      $set: { [`huntTermsAcceptedAt.${huntId}`]: new Date() },
    });
  },
});
