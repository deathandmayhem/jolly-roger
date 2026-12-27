import isAdmin from "../../lib/isAdmin";
import Jobs from "../../lib/models/Jobs";
import MeteorUsers from "../../lib/models/MeteorUsers";
import jobForMerge from "../../lib/publications/jobForMerge";
import definePublication from "./definePublication";

definePublication(jobForMerge, {
  async run({ jobId }) {
    if (!this.userId) {
      return [];
    }

    const caller = await MeteorUsers.findOneAsync(this.userId);
    return Jobs.find({
      _id: jobId,
      ...(isAdmin(caller) ? {} : { createdBy: this.userId }),
    });
  },
});
