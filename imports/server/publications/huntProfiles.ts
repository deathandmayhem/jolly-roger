import MeteorUsers from "../../lib/models/MeteorUsers";
import huntProfiles from "../../lib/publications/huntProfiles";
import { loggedIn } from "../access";
import profileFields from "../profileFields";
import definePublication from "./definePublication";
import {
  filterToPrimaryEmail,
  makeHuntFilterTransform,
} from "./profileFilters";
import republishOnUserChange from "./republishOnUserChange";

definePublication(huntProfiles, {
  // run checks hunt membership itself, because users can join the hunt while
  // they're subscribed
  access: loggedIn,
  async run({ huntId }) {
    await republishOnUserChange(
      this,
      ["hunts"],
      (u) => {
        if (!u.hunts?.includes(huntId)) {
          return undefined;
        }

        return MeteorUsers.find(
          { hunts: huntId },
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
