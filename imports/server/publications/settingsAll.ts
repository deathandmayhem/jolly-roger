import Settings from "../../lib/models/Settings";
import settingsAll from "../../lib/publications/settingsAll";
import { admin } from "../access";
import definePublication from "./definePublication";

definePublication(settingsAll, {
  access: admin,
  run() {
    return Settings.find({});
  },
});
