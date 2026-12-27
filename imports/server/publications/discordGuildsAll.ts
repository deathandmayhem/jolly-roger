import DiscordCache from "../../lib/models/DiscordCache";
import discordGuildsAll from "../../lib/publications/discordGuildsAll";
import { admin } from "../access";
import definePublication from "./definePublication";

definePublication(discordGuildsAll, {
  access: admin,
  run() {
    return DiscordCache.find({ type: "guild" });
  },
});
