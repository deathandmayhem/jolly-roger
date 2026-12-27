import Settings from "../../lib/models/Settings";
import configureTeamName from "../../methods/configureTeamName";
import { admin } from "../access";
import defineMethod from "./defineMethod";

defineMethod(configureTeamName, {
  access: admin,
  async run({ teamName }) {
    if (teamName) {
      await Settings.upsertAsync(
        { name: "teamname" },
        {
          $set: {
            value: {
              teamName,
            },
          },
        },
      );
    } else {
      await Settings.removeAsync({ name: "teamname" });
    }
  },
});
