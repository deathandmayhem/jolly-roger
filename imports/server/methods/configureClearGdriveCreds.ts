import Logger from "../../Logger";
import Settings from "../../lib/models/Settings";
import configureClearGdriveCreds from "../../methods/configureClearGdriveCreds";
import { admin } from "../access";
import defineMethod from "./defineMethod";

defineMethod(configureClearGdriveCreds, {
  access: admin,
  async run({ user }) {
    Logger.info("Clearing Gdrive creds", {
      user: user._id,
    });
    await Settings.removeAsync({ name: "gdrive.credential" });
  },
});
