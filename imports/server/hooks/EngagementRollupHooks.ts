import Logger from "../../Logger";
import ChatMessages from "../../lib/models/ChatMessages";
import Guesses from "../../lib/models/Guesses";
import { recordEngagement } from "../engagementRollup";
import type Hookset from "./Hookset";

const EngagementRollupHooks: Hookset = {
  name: "EngagementRollupHooks",

  async onChatMessageCreated(chatMessageId) {
    const message = await ChatMessages.findOneAsync(chatMessageId);
    if (!message) {
      Logger.warn("Chat message not found, skipping engagement rollup", {
        hook: "onChatMessageCreated",
        chatMessage: chatMessageId,
      });
      return;
    }
    if (!message.sender) {
      return;
    }

    await recordEngagement({
      user: message.sender,
      hunt: message.hunt,
      puzzle: message.puzzle,
      signal: "chat",
      at: message.timestamp,
      increment: true,
    });
  },

  async onGuessCreated(guessId) {
    const guess = await Guesses.findOneAsync(guessId);
    if (!guess) {
      Logger.warn("Guess not found, skipping engagement rollup", {
        hook: "onGuessCreated",
        guess: guessId,
      });
      return;
    }

    await recordEngagement({
      user: guess.createdBy,
      hunt: guess.hunt,
      puzzle: guess.puzzle,
      signal: "guess",
      at: guess.createdAt,
      increment: true,
    });
  },
};

export default EngagementRollupHooks;
