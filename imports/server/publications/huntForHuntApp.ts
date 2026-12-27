import Hunts from "../../lib/models/Hunts";
import huntForHuntApp from "../../lib/publications/huntForHuntApp";
import { loggedIn } from "../access";
import definePublication from "./definePublication";

definePublication(huntForHuntApp, {
  access: loggedIn,
  run({ huntId }) {
    return Hunts.findAllowingDeleted({ _id: huntId });
  },
});
