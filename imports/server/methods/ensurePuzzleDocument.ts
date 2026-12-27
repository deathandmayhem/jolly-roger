import Flags from "../../Flags";
import ensurePuzzleDocument from "../../methods/ensurePuzzleDocument";
import { puzzleMember } from "../access";
import { ensureDocument, ensureHuntFolderPermission } from "../gdrive";
import defineMethod from "./defineMethod";

defineMethod(ensurePuzzleDocument, {
  access: puzzleMember,
  async run(_, { user, puzzle }) {
    this.unblock();

    await ensureDocument(puzzle);

    if (await Flags.activeAsync("disable.google")) {
      return;
    }

    if (await Flags.activeAsync("disable.gdrive_permissions")) {
      return;
    }

    if (user.googleAccount) {
      await ensureHuntFolderPermission(
        puzzle.hunt,
        user._id,
        user.googleAccount,
      );
    }
  },
});
