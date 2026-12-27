import Hunts from "../../lib/models/Hunts";
import InvitationCodes from "../../lib/models/InvitationCodes";
import huntForInvitationCode from "../../lib/publications/huntForInvitationCode";
import { anyone } from "../access";
import publishJoinedQuery from "../publishJoinedQuery";
import definePublication from "./definePublication";

definePublication(huntForInvitationCode, {
  access: anyone,
  async run({ invitationCode }) {
    await publishJoinedQuery(
      this,
      {
        model: InvitationCodes,
        foreignKeys: [
          {
            field: "hunt",
            join: {
              model: Hunts,
            },
          },
        ],
      },
      { code: invitationCode },
    );
    this.ready();

    return undefined;
  },
});
