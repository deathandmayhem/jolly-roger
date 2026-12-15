import { check } from "meteor/check";
import { Meteor } from "meteor/meteor";
import Guesses from "../../lib/models/Guesses";
import Hunts from "../../lib/models/Hunts";
import MeteorUsers from "../../lib/models/MeteorUsers";
import Puzzles from "../../lib/models/Puzzles";
import { userIsInHunt } from "../../lib/permission_stubs";
import removePuzzleAnswer from "../../methods/removePuzzleAnswer";
import transitionGuess from "../transitionGuess";
import defineMethod from "./defineMethod";

defineMethod(removePuzzleAnswer, {
  async run({ puzzleId, guessId }) {
    check(this.userId, String);
    const user = await MeteorUsers.findOneAsync(this.userId);
    if (!user) {
      throw new Meteor.Error(500, "Logged-in user not found");
    }

    const puzzle = await Puzzles.findOneAsync(
      {
        _id: puzzleId,
      },
      {
        projection: {
          hunt: 1,
        },
      },
    );

    if (!puzzle) {
      throw new Meteor.Error(404, `Puzzle ${puzzleId} not found`);
    }

    const huntId = puzzle.hunt;
    const hunt = await Hunts.findOneAsync({ _id: huntId });
    if (!hunt) {
      throw new Meteor.Error(404, "No such hunt");
    }

    if (!userIsInHunt(user, hunt._id)) {
      throw new Meteor.Error(
        403,
        `You are not a member of the hunt ${hunt._id} and thus cannot remove answers from puzzles in that hunt`,
      );
    }

    if (hunt.hasGuessQueue) {
      throw new Meteor.Error(
        400,
        `Hunt ${huntId} does not support self-service answers`,
      );
    }

    const guess = await Guesses.findOneAsync({
      puzzle: puzzleId,
      _id: guessId,
    });
    if (!guess) return;
    await transitionGuess(guess, "incorrect");
  },
});
