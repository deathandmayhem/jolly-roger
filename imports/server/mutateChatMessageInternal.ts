import { Meteor } from "meteor/meteor";
import ChatMessageRevisions from "../lib/models/ChatMessageRevisions";
import type {
  ChatMessageContentType,
  ChatMessageType,
} from "../lib/models/ChatMessages";
import ChatMessages from "../lib/models/ChatMessages";

export default async function mutateChatMessageInternal({
  chatMessage,
  content,
}: {
  chatMessage: ChatMessageType;
  content?: ChatMessageContentType;
}) {
  if (!chatMessage.content) {
    throw new Meteor.Error(400, "Cannot edit a deleted message");
  }

  await ChatMessageRevisions.insertAsync({
    chatMessage: chatMessage._id,
    hunt: chatMessage.hunt,
    content: chatMessage.content,
  });

  if (content) {
    await ChatMessages.updateAsync(chatMessage._id, {
      $set: {
        content,
        edited: true,
      },
    });
  } else {
    await ChatMessages.updateAsync(chatMessage._id, {
      $unset: {
        content: 1,
      },
    });
  }

  // Note: We intentionally do not run message creation hooks on edit.
  // As a result:
  // 1. Edits will not be reflected in the Discord firehose channel (re-running
  //    DiscordHooks would post a duplicate message to Discord).
  // 2. Dingword searches and @-mention notifications will not re-run (which
  //    avoids generating duplicate notifications for existing mentions/dingwords).
}
