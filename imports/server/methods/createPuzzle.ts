import createPuzzle from "../../methods/createPuzzle";
import { huntAction } from "../access";
import addPuzzle from "../addPuzzle";
import defineMethod from "./defineMethod";

defineMethod(createPuzzle, {
  access: huntAction("editPuzzles"),
  run(puzzle) {
    return addPuzzle(puzzle);
  },
});
