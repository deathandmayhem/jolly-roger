import MeteorUsers from "../../lib/models/MeteorUsers";
import allProfiles from "../../lib/publications/allProfiles";
import { loggedIn } from "../access";
import profileFields from "../profileFields";
import definePublication from "./definePublication";
import {
  filterToPrimaryEmail,
  makeHuntFilterTransform,
} from "./profileFilters";
import republishOnUserChange from "./republishOnUserChange";

definePublication(allProfiles, {
  access: loggedIn,
  async run() {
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
