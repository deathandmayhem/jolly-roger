import InvitationCodes from "../../lib/models/InvitationCodes";
import clearHuntInvitationCode from "../../methods/clearHuntInvitationCode";
import { huntAction } from "../access";
import withLock from "../withLock";
import defineMethod from "./defineMethod";

// Clear the invitation code for the given hunt.
defineMethod(clearHuntInvitationCode, {
  access: huntAction("manageInvitationLink"),
  async run({ huntId }) {
    await withLock(`invitation_code:${huntId}`, async () => {
      for await (const code of InvitationCodes.find({ hunt: huntId })) {
        await InvitationCodes.destroyAsync(code._id);
      }
    });
  },
});
