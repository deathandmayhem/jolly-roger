import Puzzles from "../../lib/models/Puzzles";
import puzzlesForHunt from "../../lib/publications/puzzlesForHunt";
import { huntMember } from "../access";
import definePublication from "./definePublication";

definePublication(puzzlesForHunt, {
  access: huntMember,
  run({ huntId, includeDeleted = false }) {
    return Puzzles[includeDeleted ? "findAllowingDeleted" : "find"]({
      hunt: huntId,
    });
  },
});
