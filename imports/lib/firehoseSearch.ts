import z from "zod";
import type { ChatMessageType } from "./models/ChatMessages";
import { MentionableRoles } from "./models/ChatMessages";
import type { PuzzleType } from "./models/Puzzles";
import type { StrictSelector } from "./typedModel/ValidateSelector";

// One word of a search, and the IDs of everything whose name contains it
export const FirehoseSearchTerm = z.strictObject({
  text: z.string(),
  senders: z.string().array(),
  mentions: z.string().array(),
  puzzles: z.string().array(),
});
export type FirehoseSearchTermType = z.infer<typeof FirehoseSearchTerm>;

// Searches that only differ in case or whitespace have the same results
export function normalizeFirehoseSearch(search: string) {
  return search.trim().toLowerCase().replaceAll(/\s+/g, " ");
}

// Messages store their puzzle, sender and mentions as IDs, so to search by name,
// we first find the IDs of everything with a matching name. We do that in the
// browser, because it's easier for the browser to be reactive than the server.
export function firehoseSearchTerms(
  search: string,
  displayNames: Map<string, string>,
  puzzles: Map<string, PuzzleType>,
): FirehoseSearchTermType[] {
  const words = search
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length > 0);
  return words.map((text) => ({
    text,
    senders: [...displayNames]
      .filter(([, name]) => name.toLowerCase().includes(text))
      .map(([id]) => id),
    mentions: [...displayNames]
      .filter(([, name]) => `@${name.toLowerCase()}`.includes(text))
      .map(([id]) => id),
    puzzles: [...puzzles.values()]
      .filter((puzzle) => puzzle.title.toLowerCase().includes(text))
      .map((puzzle) => puzzle._id),
  }));
}

// Matches messages that contain every term somewhere: in the text, a mention,
// the sender's name, or the puzzle's title
export function firehoseSearchSelector(
  terms: FirehoseSearchTermType[],
): StrictSelector<ChatMessageType> {
  if (terms.length === 0) {
    return {};
  }

  return {
    $and: terms.map(
      ({
        text,
        senders,
        mentions,
        puzzles,
      }): StrictSelector<ChatMessageType> => ({
        $or: [
          {
            "content.children.text": {
              // we're using a regex to match substrings, so escape the text. We
              // do that by hand, because MongoDB doesn't support all of the
              // escapes that RegExp.escape uses
              $regex: text.replaceAll(/[\\^$.*+?()[\]{}|]/g, "\\$&"),
              $options: "i",
            },
          },
          { "content.children.userId": { $in: mentions } },
          {
            "content.children.roleId": {
              $in: MentionableRoles.filter((role) => `@${role}`.includes(text)),
            },
          },
          { sender: { $in: senders } },
          { puzzle: { $in: puzzles } },
          ...("jolly-roger".includes(text)
            ? [{ sender: { $exists: false } }]
            : []),
        ],
      }),
    ),
  };
}
