import type { TFunction } from "i18next";
import type { ChatMessageContentType } from "../lib/models/ChatMessages";
import nodeIsImage from "../lib/nodeIsImage";
import nodeIsMention from "../lib/nodeIsMention";
import nodeIsRoleMention from "../lib/nodeIsRoleMention";

export default function flattenChatContent(
  content: ChatMessageContentType,
  displayNames: Map<string, string>,
  t: TFunction,
): string {
  return content.children
    .map((child) => {
      if (nodeIsMention(child)) {
        return ` @${displayNames.get(child.userId) ?? "???"} `;
      } else if (nodeIsRoleMention(child)) {
        return ` @${child.roleId} `;
      } else if (nodeIsImage(child)) {
        return t("chat.image", "[image]");
      } else {
        return child.text;
      }
    })
    .join(" ");
}
