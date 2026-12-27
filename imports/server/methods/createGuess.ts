import { Meteor } from "meteor/meteor";
import Logger from "../../Logger";
import Hunts from "../../lib/models/Hunts";
import createGuess from "../../methods/createGuess";
import { answerify } from "../../model-helpers";
import { puzzleMember } from "../access";
import createGuessInternal from "../createGuessInternal";
import sendChatMessageInternal from "../sendChatMessageInternal";
import defineMethod from "./defineMethod";

defineMethod(createGuess, {
  access: puzzleMember,
  async run({ guess: rawGuess, direction, confidence }, { user, puzzle }) {
    // Normalize up front so the insert, log line, and chat message all use
    // the same canonical form. (The client uppercases as you type, but
    // that's a courtesy, not a guarantee.)
    const guess = answerify(rawGuess);

    const hunt = await Hunts.findOneAsync(puzzle.hunt);

    if (!hunt) {
      throw new Meteor.Error(404, "No such hunt");
    }

    if (!hunt.hasGuessQueue) {
      throw new Meteor.Error(
        404,
        "Hunt does not allow you to submit guesses, only answers",
      );
    }

    Logger.info("New guess", {
      hunt: puzzle.hunt,
      puzzle: puzzle._id,
      guess,
      direction,
      confidence,
    });
    const guessId = await createGuessInternal({
      hunt: puzzle.hunt,
      puzzle: puzzle._id,
      guess,
      direction,
      confidence,
      state: "pending",
    });

    const content = {
      type: "message" as const,
      children: [
        { text: "" },
        {
          type: "mention" as const,
          userId: user._id,
        },
        { text: ` submitted guess \`${guess}\`` },
      ],
    };
    await sendChatMessageInternal({
      puzzleId: puzzle._id,
      content,
      sender: undefined,
    });

    return guessId;
  },
});
