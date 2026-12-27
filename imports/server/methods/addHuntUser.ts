import addHuntUser from "../../methods/addHuntUser";
import { huntAction } from "../access";
import addUserToHunt from "../addUserToHunt";
import defineMethod from "./defineMethod";

defineMethod(addHuntUser, {
  access: huntAction("inviteUsers"),
  async run({ email }, { user, hunt }) {
    await addUserToHunt({ hunt, email, invitedBy: user._id });
  },
});
