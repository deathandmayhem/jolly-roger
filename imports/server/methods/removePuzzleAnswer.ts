import { Meteor } from "meteor/meteor";
import Guesses from "../../lib/models/Guesses";
import Hunts from "../../lib/models/Hunts";
import removePuzzleAnswer from "../../methods/removePuzzleAnswer";
import { puzzleMember } from "../access";
import transitionGuess from "../transitionGuess";
import defineMethod from "./defineMethod";

defineMethod(removePuzzleAnswer, {
  access: puzzleMember,
  async run({ guessId }, { puzzle }) {
    const huntId = puzzle.hunt;
    const hunt = await Hunts.findOneAsync({ _id: huntId });
    if (!hunt) {
      throw new Meteor.Error(404, "No such hunt");
    }

    if (hunt.hasGuessQueue) {
      throw new Meteor.Error(
        400,
        `Hunt ${huntId} does not support self-service answers`,
      );
    }

    const guess = await Guesses.findOneAsync({
      puzzle: puzzle._id,
      _id: guessId,
    });
    if (!guess) return;
    await transitionGuess(guess, "incorrect");
  },
});
