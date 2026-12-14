import type { Meteor } from "meteor/meteor";
import type {
  ChatMessageContentType,
  ChatMessageType,
} from "./models/ChatMessages";
import nodeIsMention from "./nodeIsMention";
import nodeIsRoleMention from "./nodeIsRoleMention";
import nodeIsText from "./nodeIsText";
import { listAllRolesForHunt } from "./permission_stubs";

type NeededChatFields = "content" | "sender" | "hunt";
type PartialChatMessageType = Pick<ChatMessageType, NeededChatFields>;

// Scripts written without spaces between words. Each of their characters
// counts as a word, so a dingword in them matches anywhere in the text.
const UNSPACED_CHARACTER =
  /[\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}]/gu;
// The accents used with Latin, Greek and Cyrillic letters. Marks in other
// scripts (like Japanese voicing marks) change which letter it is, so we keep
// them.
const ACCENT = /[\u0300-\u036F]/gu;
const WORD_SEPARATOR = /[^\p{L}\p{N}\p{M}]+/u;
const QUOTED = /^["“].*["”]$/su;

function splitWords(text: string): string[] {
  return text
    .normalize("NFKD")
    .replaceAll(ACCENT, "")
    .normalize("NFC")
    .toLowerCase()
    .replaceAll(UNSPACED_CHARACTER, " $& ")
    .split(WORD_SEPARATOR)
    .filter((word) => word.length > 0);
}

export function normalizedForDingwordSearch(
  chatMessage: PartialChatMessageType,
): string[] {
  return splitWords(
    chatMessage.content?.children
      .map((child) => {
        if (nodeIsText(child)) {
          return child.text;
        } else {
          // No need to look for dingwords in @-mentions, but let them split words
          return " ";
        }
      })
      .join("") ?? "",
  );
}

// A dingword matches when its words appear consecutively in the message. The
// last word matches as a prefix, unless the dingword is quoted.
export function matchingDingwords(
  messageWords: string[],
  dingwords: string[],
): string[] {
  return dingwords.filter((dingword) => {
    const words = splitWords(dingword);
    const exact = QUOTED.test(dingword.trim());
    const lastIndex = words.length - 1;
    return (
      words.length > 0 &&
      messageWords.some((_, start) =>
        words.every((word, i) => {
          const messageWord = messageWords[start + i];
          if (messageWord === undefined) {
            return false;
          }
          return i === lastIndex && !exact
            ? messageWord.startsWith(word)
            : messageWord === word;
        }),
      )
    );
  });
}

export function contentMentionsUser(
  content: ChatMessageContentType | undefined,
  userId: string,
  roles: string[],
): boolean {
  return (content?.children ?? []).some((child) => {
    if (nodeIsMention(child)) {
      return child.userId === userId;
    } else if (nodeIsRoleMention(child)) {
      return roles.includes(child.roleId);
    } else {
      return false;
    }
  });
}

export function messageDingsUser(
  chatMessage: PartialChatMessageType,
  user: Meteor.User,
): boolean {
  if (chatMessage.sender === user._id || chatMessage.sender === undefined) {
    // You can never be dinged by yourself, nor by system messages.
    return false;
  }
  const dingedByDingwords =
    matchingDingwords(
      normalizedForDingwordSearch(chatMessage),
      user.dingwords ?? [],
    ).length > 0;
  const roles = listAllRolesForHunt(user, { _id: chatMessage.hunt });
  return (
    dingedByDingwords ||
    contentMentionsUser(chatMessage.content, user._id, roles)
  );
}
