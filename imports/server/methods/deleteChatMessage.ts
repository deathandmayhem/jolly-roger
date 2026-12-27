import deleteChatMessage from "../../methods/deleteChatMessage";
import { ownChatMessage } from "../access";
import mutateChatMessageInternal from "../mutateChatMessageInternal";
import defineMethod from "./defineMethod";

defineMethod(deleteChatMessage, {
  access: ownChatMessage,
  async run(_args, { chatMessage }) {
    await mutateChatMessageInternal({
      chatMessage,
    });
  },
});
