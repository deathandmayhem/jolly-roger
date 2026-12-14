import z from "zod";
import { AttentionStateSignal } from "../lib/engagement/attentionSignals";
import { Id } from "../lib/typedModel/regexes";
import TypedMethod from "./TypedMethod";

// How long ago the value changed on the client, in milliseconds
const age = z.number().int().nonnegative();

export default new TypedMethod(
  "AttentionStates.methods.report",
  z.tuple([
    z.strictObject({
      tab: z.string().regex(Id),
      context: z.strictObject({
        huntId: z.string().optional(),
        puzzleId: z.string().optional(),
        age,
      }),
      signals: z.record(
        AttentionStateSignal,
        z.strictObject({ value: z.boolean(), age }),
      ),
    }),
  ]),
  z.void(),
  { warnOnUnload: false, breadcrumbs: false },
);
