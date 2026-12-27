import Hunts from "../../lib/models/Hunts";
import destroyHunt from "../../methods/destroyHunt";
import { huntOwner } from "../access";
import defineMethod from "./defineMethod";

defineMethod(destroyHunt, {
  access: huntOwner,
  async run({ huntId }) {
    await Hunts.destroyAsync(huntId);
  },
});
