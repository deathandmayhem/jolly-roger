import { Meteor } from "meteor/meteor";
import Flags from "../../Flags";
import Documents from "../../lib/models/Documents";
import Puzzles from "../../lib/models/Puzzles";
import undestroyPuzzle from "../../methods/undestroyPuzzle";
import { huntAction, loggedIn } from "../access";
import { makeReadWrite } from "../gdrive";
import defineMethod from "./defineMethod";

defineMethod(undestroyPuzzle, {
  async access(maybeUser, { puzzleId }) {
    const { user } = loggedIn(maybeUser);
    const puzzle = await Puzzles.findOneDeletedAsync(puzzleId);
    if (!puzzle) {
      throw new Meteor.Error(404, "Unknown puzzle id");
    }
    await huntAction("deletePuzzles")(user, { huntId: puzzle.hunt });
    return { user, puzzle };
  },
  async run({ puzzleId }) {
    await Puzzles.updateAsync(puzzleId, {
      $set: {
        deleted: false,
      },
      $unset: {
        replacedBy: 1,
      },
    });

    if (await Flags.activeAsync("disable.google")) {
      return;
    }

    if (await Flags.activeAsync("disable.gdrive_permissions")) {
      return;
    }

    const document = await Documents.findOneAsync({ puzzle: puzzleId });

    if (document) {
      await makeReadWrite(document.value.id);
    }
  },
});
