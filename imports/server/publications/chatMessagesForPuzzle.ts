import ChatMessages from "../../lib/models/ChatMessages";
import chatMessagesForPuzzle from "../../lib/publications/chatMessagesForPuzzle";
import { huntMember } from "../access";
import definePublication from "./definePublication";

definePublication(chatMessagesForPuzzle, {
  access: huntMember,
  run({ puzzleId, huntId }) {
    return ChatMessages.find({
      puzzle: puzzleId,
      hunt: huntId,
    });
  },
});
