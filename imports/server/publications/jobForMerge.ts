import isAdmin from "../../lib/isAdmin";
import Jobs from "../../lib/models/Jobs";
import jobForMerge from "../../lib/publications/jobForMerge";
import { loggedIn } from "../access";
import definePublication from "./definePublication";

definePublication(jobForMerge, {
  access: loggedIn,
  run({ jobId }, { user }) {
    return Jobs.find({
      _id: jobId,
      ...(isAdmin(user) ? {} : { createdBy: user._id }),
    });
  },
});
