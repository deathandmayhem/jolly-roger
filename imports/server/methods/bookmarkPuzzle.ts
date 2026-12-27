import Bookmarks from "../../lib/models/Bookmarks";
import bookmarkPuzzle from "../../methods/bookmarkPuzzle";
import { puzzleMember } from "../access";
import ignoringDuplicateKeyErrors from "../ignoringDuplicateKeyErrors";
import defineMethod from "./defineMethod";

defineMethod(bookmarkPuzzle, {
  access: puzzleMember,
  async run({ bookmark }, { user, puzzle }) {
    if (bookmark) {
      await ignoringDuplicateKeyErrors(async () => {
        await Bookmarks.insertAsync({
          hunt: puzzle.hunt,
          user: user._id,
          puzzle: puzzle._id,
        });
      });
    } else {
      await Bookmarks.removeAsync({
        hunt: puzzle.hunt,
        user: user._id,
        puzzle: puzzle._id,
      });
    }
  },
});
