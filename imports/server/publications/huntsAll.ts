import Hunts from "../../lib/models/Hunts";
import huntsAll from "../../lib/publications/huntsAll";
import { loggedIn } from "../access";
import definePublication from "./definePublication";

definePublication(huntsAll, {
  access: loggedIn,
  run() {
    return Hunts.find();
  },
});
