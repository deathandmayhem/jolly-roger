import Logger from "../../Logger";
import Settings from "../../lib/models/Settings";
import configureDiscordBot from "../../methods/configureDiscordBot";
import { admin } from "../access";
import defineMethod from "./defineMethod";

defineMethod(configureDiscordBot, {
  access: admin,
  async run({ token }) {
    if (token) {
      Logger.info("Configuring discord bot token (token redacted)");
      await Settings.upsertAsync(
        { name: "discord.bot" },
        { $set: { "value.token": token } },
      );
    } else {
      Logger.info("Discarding discord bot token");
      await Settings.removeAsync({ name: "discord.bot" });
    }
  },
});
