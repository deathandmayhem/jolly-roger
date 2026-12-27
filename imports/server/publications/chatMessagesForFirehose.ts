import { firehoseSearchSelector } from "../../lib/firehoseSearch";
import ChatMessages from "../../lib/models/ChatMessages";
import chatMessagesForFirehose from "../../lib/publications/chatMessagesForFirehose";
import { huntMember } from "../access";
import definePublication from "./definePublication";

definePublication(chatMessagesForFirehose, {
  access: huntMember,
  run({ huntId, since, before, search }) {
    return ChatMessages.find(
      {
        ...firehoseSearchSelector(search),
        hunt: huntId,
        timestamp: { $gte: since, ...(before && { $lt: before }) },
      },
      // newest first, so that if a page arrives in pieces, each piece is added
      // above the previous one. The client can't keep your place if messages are
      // added in the middle of the list.
      { sort: { timestamp: -1 } },
    );
  },
});
