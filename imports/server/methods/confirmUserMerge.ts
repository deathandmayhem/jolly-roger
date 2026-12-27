import { Meteor } from "meteor/meteor";
import Logger from "../../Logger";
import mergeUsers from "../../lib/jobs/mergeUsers";
import confirmUserMerge from "../../methods/confirmUserMerge";
import { admin } from "../access";
import enqueueJob from "../jobs/framework/enqueueJob";
import defineMethod from "./defineMethod";

defineMethod(confirmUserMerge, {
  access: admin,
  run({ sourceUser, targetUser }, { user }) {
    if (sourceUser === targetUser) {
      throw new Meteor.Error(400, "Cannot merge a user with themselves");
    }

    Logger.info("Enqueuing user merge", {
      sourceUser,
      targetUser,
      initiatedBy: user._id,
    });

    return enqueueJob(mergeUsers, { sourceUser, targetUser });
  },
});
