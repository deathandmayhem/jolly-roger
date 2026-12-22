import { z } from "zod";
import { foreignKey } from "../typedModel/customTypes";
import type { ModelType } from "../typedModel/Model";
import Model from "../typedModel/Model";

export const EngagementSignal = z.enum(["chat", "guess", "docEdit", "call"]);
export type EngagementSignalType = z.infer<typeof EngagementSignal>;

const EngagementRollup = z.object({
  user: foreignKey,
  hunt: foreignKey,
  puzzle: foreignKey,
  lastActivity: z.date(),
  last: z.object({
    chat: z.date().optional(),
    guess: z.date().optional(),
    docEdit: z.date().optional(),
    call: z.date().optional(),
  }),
  // chat and guess count events, while docEdit and call count the
  // ACTIVITY_GRANULARITY buckets that had any activity
  count: z.object({
    chat: z.int32().nonnegative().optional(),
    guess: z.int32().nonnegative().optional(),
    docEdit: z.int32().nonnegative().optional(),
    call: z.int32().nonnegative().optional(),
  }),
});

const EngagementRollups = new Model("jr_engagement_rollups", EngagementRollup);
EngagementRollups.addIndex({ user: 1, puzzle: 1 }, { unique: true });
EngagementRollups.addIndex({ user: 1, lastActivity: 1 });
EngagementRollups.addIndex({ hunt: 1, lastActivity: 1 });
export type EngagementRollupType = ModelType<typeof EngagementRollups>;

export default EngagementRollups;
