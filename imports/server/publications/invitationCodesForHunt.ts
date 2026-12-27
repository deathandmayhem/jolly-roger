import InvitationCodes from "../../lib/models/InvitationCodes";
import invitationCodesForHunt from "../../lib/publications/invitationCodesForHunt";
import { huntAction } from "../access";
import definePublication from "./definePublication";

definePublication(invitationCodesForHunt, {
  access: huntAction("inviteUsers"),
  run({ huntId }) {
    return InvitationCodes.find({
      hunt: huntId,
    });
  },
});
