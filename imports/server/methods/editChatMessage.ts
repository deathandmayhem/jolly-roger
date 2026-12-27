import { checkChatMessageContent } from "../../lib/models/ChatMessages";
import editChatMessage from "../../methods/editChatMessage";
import { ownChatMessage } from "../access";
import mutateChatMessageInternal from "../mutateChatMessageInternal";
import defineMethod from "./defineMethod";

defineMethod(editChatMessage, {
  access: ownChatMessage,
  async run({ content }, { chatMessage }) {
    const contentObj = JSON.parse(content);
    checkChatMessageContent(contentObj);

    await mutateChatMessageInternal({
      chatMessage,
      content: contentObj,
    });
  },
});
