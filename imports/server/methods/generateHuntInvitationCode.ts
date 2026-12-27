import { Random } from "meteor/random";
import InvitationCodes from "../../lib/models/InvitationCodes";
import generateHuntInvitationCode from "../../methods/generateHuntInvitationCode";
import { huntAction } from "../access";
import withLock from "../withLock";
import defineMethod from "./defineMethod";

// Generate (or regenerate) an invitation code for the given hunt.
defineMethod(generateHuntInvitationCode, {
  access: huntAction("manageInvitationLink"),
  async run({ huntId }) {
    const newInvitationCode = Random.id();

    await withLock(`invitation_code:${huntId}`, async () => {
      for await (const code of InvitationCodes.find({ hunt: huntId })) {
        await InvitationCodes.destroyAsync(code._id);
      }

      await InvitationCodes.insertAsync({
        code: newInvitationCode,
        hunt: huntId,
      });
    });

    return newInvitationCode;
  },
});
