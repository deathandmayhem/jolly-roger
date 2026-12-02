import { contentMentionsUser } from "../lib/dingwordLogic";
import { groupedBy, sortedBy } from "../lib/listUtils";
import type { ChatNotificationType } from "../lib/models/ChatNotifications";

export type DingwordGroup = {
  puzzle: string;
  hunt: string;
  notifications: ChatNotificationType[];
};

export default function partitionChatNotifications(
  notifications: ChatNotificationType[],
  selfUserId: string,
  rolesByHunt: Map<string, string[]>,
): { mentions: ChatNotificationType[]; dingwordGroups: DingwordGroup[] } {
  const mentions: ChatNotificationType[] = [];
  const dingwordMatches: ChatNotificationType[] = [];
  notifications.forEach((cn) => {
    const roles = rolesByHunt.get(cn.hunt) ?? [];
    if (contentMentionsUser(cn.content, selfUserId, roles)) {
      mentions.push(cn);
    } else {
      dingwordMatches.push(cn);
    }
  });

  const dingwordGroups = [
    ...groupedBy(dingwordMatches, (cn) => cn.puzzle).values(),
  ].map((group) => {
    const notifications = sortedBy(group, (cn) => cn.timestamp.getTime());
    return {
      puzzle: notifications[0]!.puzzle,
      hunt: notifications[0]!.hunt,
      notifications,
    };
  });

  return {
    mentions,
    dingwordGroups: sortedBy(
      dingwordGroups,
      (g) => -g.notifications.at(-1)!.timestamp.getTime(),
    ),
  };
}
