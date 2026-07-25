import MeteorUsers from "../../lib/models/MeteorUsers";
import Tags from "../../lib/models/Tags";
import tagsForHunt from "../../lib/publications/tagsForHunt";
import definePublication from "./definePublication";

definePublication(tagsForHunt, {
  async run({ huntId }) {
    if (!this.userId) {
      return [];
    }

    const user = await MeteorUsers.findOneAsync(this.userId);
    if (!user?.hunts?.includes(huntId)) {
      return [];
    }

    return [Tags.find({ hunt: huntId })];
  },
});
