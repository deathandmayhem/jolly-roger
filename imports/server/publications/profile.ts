import MeteorUsers from "../../lib/models/MeteorUsers";
import profile from "../../lib/publications/profile";
import profileFields from "../profileFields";
import definePublication from "./definePublication";
import {
  filterToPrimaryEmail,
  makeHuntFilterTransform,
} from "./profileFilters";
import republishOnUserChange from "./republishOnUserChange";

definePublication(profile, {
  async run({ userId }) {
    if (!this.userId) {
      return [];
    }

    await republishOnUserChange(
      this,
      ["hunts"],
      (u) => {
        // Profiles are public if you have any hunts in common
        return MeteorUsers.find(
          { _id: userId, hunts: { $in: u.hunts ?? [] } },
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
