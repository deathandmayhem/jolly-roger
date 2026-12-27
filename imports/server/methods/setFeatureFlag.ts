import FeatureFlags from "../../lib/models/FeatureFlags";
import setFeatureFlag from "../../methods/setFeatureFlag";
import { admin } from "../access";
import defineMethod from "./defineMethod";

defineMethod(setFeatureFlag, {
  access: admin,
  async run({ name, type }) {
    await FeatureFlags.upsertAsync({ name }, { $set: { type } });
  },
});
