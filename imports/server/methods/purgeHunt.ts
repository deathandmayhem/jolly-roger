import purgeHunt from "../../lib/jobs/purgeHunt";
import purgeHuntMethod from "../../methods/purgeHunt";
import { huntAction } from "../access";
import enqueueJob from "../jobs/framework/enqueueJob";
import defineMethod from "./defineMethod";

defineMethod(purgeHuntMethod, {
  access: huntAction("purgeHunt"),
  async run({ huntId }) {
    await enqueueJob(purgeHunt, { huntId });
  },
});
