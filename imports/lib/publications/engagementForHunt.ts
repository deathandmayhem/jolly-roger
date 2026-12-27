import z from "zod";
import TypedPublication from "./TypedPublication";

export const ENGAGEMENT_COLLECTION = "puzzle_engagement";

// A row exists while the user has the puzzle open. If neither flag is set, it's
// only open.
export type PublishedEngagement = {
  _id: string; // `${puzzle}/${user}`
  hunt: string;
  puzzle: string;
  user: string;
  working: boolean;
  focus: boolean;
};

export default new TypedPublication(
  "Engagement.publications.forHunt",
  z.tuple([
    z.strictObject({
      huntId: z.string(),
    }),
  ]),
);
