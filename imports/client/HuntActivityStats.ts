import { Mongo } from "meteor/mongo";
import type { PublishedHuntActivityStats } from "../lib/config/activityTracking";
import { HUNT_ACTIVITY_STATS_COLLECTION } from "../lib/config/activityTracking";

export default new Mongo.Collection<PublishedHuntActivityStats>(
  HUNT_ACTIVITY_STATS_COLLECTION,
);
