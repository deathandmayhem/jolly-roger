import MeteorUsers from "../../lib/models/MeteorUsers";
import allProfiles from "../../lib/publications/allProfiles";
import profileFields from "../profileFields";
import definePublication from "./definePublication";
import {
  filterToPrimaryEmail,
  makeHuntFilterTransform,
} from "./profileFilters";
import republishOnUserChange from "./republishOnUserChange";

definePublication(allProfiles, {
  async run() {
    if (!this.userId) {
      return [];
    }

    await republishOnUserChange(
      this,
      ["hunts"],
      (u) => {
        return MeteorUsers.find(
          { hunts: { $in: u.hunts ?? [] } },
          {
            projection: {
              "emails.address": 1,
              hunts: 1,
              ...profileFields,
            },
          },
        );
      },
      (u) => {
        const huntFilter = makeHuntFilterTransform(u.hunts);
        return (published) => filterToPrimaryEmail(huntFilter(published));
      },
    );

    return undefined;
  },
});
