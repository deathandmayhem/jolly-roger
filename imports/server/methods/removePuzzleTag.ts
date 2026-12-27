import Logger from "../../Logger";
import Puzzles from "../../lib/models/Puzzles";
import removePuzzleTag from "../../methods/removePuzzleTag";
import { puzzleMember } from "../access";
import defineMethod from "./defineMethod";

defineMethod(removePuzzleTag, {
  access: puzzleMember,
  async run({ tagId }, { puzzle }) {
    Logger.info("Untagging puzzle", { puzzle: puzzle._id, tag: tagId });
    await Puzzles.updateAsync(
      {
        _id: puzzle._id,
      },
      {
        $pull: {
          tags: tagId,
        },
      },
    );
  },
});
