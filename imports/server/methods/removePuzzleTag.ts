import { check } from "meteor/check";
import { Meteor } from "meteor/meteor";
import Logger from "../../Logger";
import MeteorUsers from "../../lib/models/MeteorUsers";
import Puzzles from "../../lib/models/Puzzles";
import { userIsInHunt } from "../../lib/permission_stubs";
import removePuzzleTag from "../../methods/removePuzzleTag";
import defineMethod from "./defineMethod";

defineMethod(removePuzzleTag, {
  async run({ puzzleId, tagId }) {
    check(this.userId, String);
    const user = await MeteorUsers.findOneAsync(this.userId);
    if (!user) {
      throw new Meteor.Error(500, "Logged-in user not found");
    }

    const puzzle = await Puzzles.findOneAsync(puzzleId, {
      projection: { hunt: 1 },
    });
    if (!puzzle) {
      throw new Meteor.Error(404, `Puzzle ${puzzleId} not found`);
    }

    if (!userIsInHunt(user, puzzle.hunt)) {
      throw new Meteor.Error(
        403,
        `You are not a member of the hunt ${puzzle.hunt} and thus cannot remove tags from puzzles in that hunt`,
      );
    }

    Logger.info("Untagging puzzle", { puzzle: puzzleId, tag: tagId });
    await Puzzles.updateAsync(
      {
        _id: puzzleId,
      },
      {
        $pull: {
          tags: tagId,
        },
      },
    );
  },
});
