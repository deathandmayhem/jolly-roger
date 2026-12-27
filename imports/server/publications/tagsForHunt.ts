import Tags from "../../lib/models/Tags";
import tagsForHunt from "../../lib/publications/tagsForHunt";
import { huntMember } from "../access";
import definePublication from "./definePublication";

definePublication(tagsForHunt, {
  access: huntMember,
  run({ huntId }) {
    return [Tags.find({ hunt: huntId })];
  },
});
