import Logger from "../../Logger";
import Puzzles from "../../lib/models/Puzzles";
import addPuzzleTag from "../../methods/addPuzzleTag";
import { puzzleMember } from "../access";
import getOrCreateTagByName from "../getOrCreateTagByName";
import defineMethod from "./defineMethod";

defineMethod(addPuzzleTag, {
  access: puzzleMember,
  async run({ tagName }, { puzzle }) {
    const tagId = await getOrCreateTagByName(puzzle.hunt, tagName);

    Logger.info("Tagging puzzle", { puzzle: puzzle._id, tag: tagName });
    await Puzzles.updateAsync(
      {
        _id: puzzle._id,
      },
      {
        $addToSet: {
          tags: tagId,
        },
      },
    );
  },
});
