import Logger from "../../Logger";
import DiscordCache from "../../lib/models/DiscordCache";
import Settings from "../../lib/models/Settings";
import discordChannelsForConfiguredGuild from "../../lib/publications/discordChannelsForConfiguredGuild";
import { admin } from "../access";
import definePublication from "./definePublication";

definePublication(discordChannelsForConfiguredGuild, {
  access: admin,
  async run() {
    const guildSetting = await Settings.findOneAsync({ name: "discord.guild" });
    if (!guildSetting) {
      Logger.info("No discord guild configured; will not expose the cache");
      return [];
    }

    const guildId = guildSetting.value?.guild?.id;
    if (!guildId) {
      Logger.info("No discord guild configured; will not expose the cache");
      return [];
    }

    return DiscordCache.find({ type: "channel", "object.guild": guildId });
  },
});
