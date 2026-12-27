import { Meteor } from "meteor/meteor";
import Logger from "../../Logger";
import Guesses from "../../lib/models/Guesses";
import Puzzles from "../../lib/models/Puzzles";
import setGuessState from "../../methods/setGuessState";
import { huntAction, loggedIn } from "../access";
import transitionGuess from "../transitionGuess";
import defineMethod from "./defineMethod";

defineMethod(setGuessState, {
  async access(maybeUser, { guessId }) {
    const { user } = loggedIn(maybeUser);
    const guess = await Guesses.findOneAsync(guessId);
    if (!guess) {
      throw new Meteor.Error(404, "No such guess");
    }

    const puzzle = await Puzzles.findOneAsync(guess.puzzle);
    if (!puzzle) {
      throw new Meteor.Error(404, "Puzzle is deleted");
    }

    await huntAction("operateGuessQueue")(user, { huntId: guess.hunt });
    return { user, guess };
  },
  async run({ state, additionalNotes }, { guess }) {
    Logger.info("Transitioning guess to new state", {
      guess: guess._id,
      state,
      additionalNotes,
    });
    await transitionGuess(guess, state, additionalNotes);
  },
});
