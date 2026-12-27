import { checkChatMessageContent } from "../../lib/models/ChatMessages";
import sendChatMessage from "../../methods/sendChatMessage";
import { puzzleMember } from "../access";
import sendChatMessageInternal from "../sendChatMessageInternal";
import defineMethod from "./defineMethod";

defineMethod(sendChatMessage, {
  access: puzzleMember,
  async run({ content }, { user, puzzle }) {
    const contentObj = JSON.parse(content);
    checkChatMessageContent(contentObj);

    await sendChatMessageInternal({
      puzzleId: puzzle._id,
      content: contentObj,
      sender: user._id,
    });
  },
});
