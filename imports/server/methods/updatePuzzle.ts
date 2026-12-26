import { check } from "meteor/check";
import { Meteor } from "meteor/meteor";
import Logger from "../../Logger";
import Hunts from "../../lib/models/Hunts";
import MeteorUsers from "../../lib/models/MeteorUsers";
import type { PuzzleType } from "../../lib/models/Puzzles";
import Puzzles, { EditablePuzzle } from "../../lib/models/Puzzles";
import { checkUserHasPermissionForAction } from "../../lib/permission_stubs";
import updatePuzzle from "../../methods/updatePuzzle";
import GlobalHooks from "../GlobalHooks";
import { ensureDocument, renameDocument } from "../gdrive";
import getOrCreateTagByName from "../getOrCreateTagByName";
import getTeamName from "../getTeamName";
import defineMethod from "./defineMethod";

defineMethod(updatePuzzle, {
  async run({ puzzleId, tags, ...value }) {
    const { title, expectedAnswerCount, completedWithNoAnswer } = value;
    check(this.userId, String);

    const oldPuzzle = await Puzzles.findOneAllowingDeletedAsync(puzzleId);
    if (!oldPuzzle) {
      throw new Meteor.Error(404, "Unknown puzzle id");
    }
    const hunt = await Hunts.findOneAsync(oldPuzzle.hunt);
    checkUserHasPermissionForAction(
      await MeteorUsers.findOneAsync(this.userId),
      hunt,
      "editPuzzles",
    );

    // Look up each tag by name and map them to tag IDs.
    const tagIds = await Promise.all(
      tags.map((tagName) => {
        return getOrCreateTagByName(oldPuzzle.hunt, tagName);
      }),
    );

    Logger.info("Updating a puzzle", {
      hunt: oldPuzzle.hunt,
      puzzle: puzzleId,
      title,
      expectedAnswerCount,
      completedWithNoAnswer,
    });

    // $set will not remove keys from a document, so any editable field that the
    // caller left out has to go in $unset instead.
    const toSet: { [key in keyof PuzzleType]?: any } = {
      tags: [...new Set(tagIds)],
    };
    const toUnset: { [key in keyof PuzzleType]?: "" } = {};
    Object.keys(EditablePuzzle.shape).forEach((key: string) => {
      const typedKey = key as keyof typeof EditablePuzzle.shape;
      if (value[typedKey] === undefined) {
        toUnset[typedKey] = "";
      } else {
        toSet[typedKey] = value[typedKey];
      }
    });
    await Puzzles.updateAsync(puzzleId, { $set: toSet, $unset: toUnset });

    // Run any puzzle update hooks
    Meteor.defer(() => {
      void GlobalHooks.runPuzzleUpdatedHooks(puzzleId, oldPuzzle);
    });

    if (oldPuzzle.title !== title) {
      Meteor.defer(() => {
        (async () => {
          const doc = await ensureDocument({
            _id: puzzleId,
            title,
            hunt: oldPuzzle.hunt,
          });
          const teamName = await getTeamName();
          await renameDocument(doc.value.id, `${title}: ${teamName}`);
        })().catch((error) => {
          Logger.error("Error renaming puzzle document", {
            puzzle: puzzleId,
            error,
          });
        });
      });
    }
  },
});
