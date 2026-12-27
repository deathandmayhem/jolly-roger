import FeatureFlags from "../../lib/models/FeatureFlags";
import featureFlagsAll from "../../lib/publications/featureFlagsAll";
import { anyone } from "../access";
import definePublication from "./definePublication";

definePublication(featureFlagsAll, {
  access: anyone,
  run() {
    return FeatureFlags.find();
  },
});
