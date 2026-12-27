import Settings from "../../lib/models/Settings";
import settingsByName from "../../lib/publications/settingsByName";
import { admin } from "../access";
import definePublication from "./definePublication";

definePublication(settingsByName, {
  access: admin,
  run({ name }) {
    return Settings.find({ name });
  },
});
