import Logger from "../../Logger";
import Settings from "../../lib/models/Settings";
import configureDiscordBotGuild from "../../methods/configureDiscordBotGuild";
import { admin } from "../access";
import defineMethod from "./defineMethod";

defineMethod(configureDiscordBotGuild, {
  access: admin,
  async run({ guild }) {
    if (guild) {
      Logger.info("Configuring discord bot guild", guild);
      await Settings.upsertAsync(
        { name: "discord.guild" },
        {
          $set: { "value.guild": guild },
        },
      );
    } else {
      await Settings.removeAsync({ name: "discord.guild" });
    }
  },
});
