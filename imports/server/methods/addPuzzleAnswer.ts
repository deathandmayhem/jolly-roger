import { Meteor } from "meteor/meteor";
import i18n from "i18next";
import Logger from "../../Logger";
import { contentFromMessage } from "../../lib/models/ChatMessages";
import Hunts from "../../lib/models/Hunts";
import Puzzles from "../../lib/models/Puzzles";
import addPuzzleAnswer from "../../methods/addPuzzleAnswer";
import { answerify } from "../../model-helpers";
import { puzzleMember } from "../access";
import createGuessInternal from "../createGuessInternal";
import GlobalHooks from "../GlobalHooks";
import { serverLanguage } from "../lang";
import sendChatMessageInternal from "../sendChatMessageInternal";
import defineMethod from "./defineMethod";

defineMethod(addPuzzleAnswer, {
  access: puzzleMember,
  async run({ answer: rawAnswer }, { user, puzzle }) {
    // Normalize up front so the $ne filter, $addToSet, chat message, and
    // hooks all use the same canonical form.
    const answer = answerify(rawAnswer);

    const hunt = await Hunts.findOneAsync(puzzle.hunt);

    if (!hunt) {
      throw new Meteor.Error(404, "No such hunt");
    }

    if (hunt.hasGuessQueue) {
      throw new Meteor.Error(
        404,
        "Hunt does not allow you to enter answers directly",
      );
    }

    // Use $ne as an atomic guard so that two concurrent submissions of
    // the same answer race on this update and exactly one wins.
    const updated = await Puzzles.updateAsync(
      {
        _id: puzzle._id,
        answers: { $ne: answer },
      },
      {
        $addToSet: {
          answers: answer,
        },
      },
    );

    if (updated === 0) {
      throw new Meteor.Error(409, "Answer already exists for this puzzle");
    }

    Logger.info("New correct guess", {
      hunt: puzzle.hunt,
      puzzle: puzzle._id,
      user: user._id,
      guess: answer,
    });
    await createGuessInternal({
      hunt: puzzle.hunt,
      puzzle: puzzle._id,
      guess: answer,
      state: "correct",
    });

    const message = i18n.t(
      "puzzle.answerOrGuess.acceptedAnswer",
      `\`{{guess}}\` was accepted as the correct answer`,
      { lng: serverLanguage, guess: answer },
    );
    const content = contentFromMessage(message);
    await sendChatMessageInternal({
      puzzleId: puzzle._id,
      content,
      sender: undefined,
    });
    await GlobalHooks.runPuzzleSolvedHooks(puzzle._id, answer);
  },
});
