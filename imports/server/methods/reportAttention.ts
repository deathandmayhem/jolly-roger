import { AttentionStateSignal } from "../../lib/engagement/attentionSignals";
import MeteorUsers from "../../lib/models/MeteorUsers";
import { Id } from "../../lib/typedModel/regexes";
import reportAttention from "../../methods/reportAttention";
import type { AttentionReport } from "../attentionLog";
import { recordReport } from "../attentionLog";
import defineMethod from "./defineMethod";

defineMethod(reportAttention, {
  async run({ tab, context, signals }) {
    if (!this.userId || !this.connection) {
      return;
    }
    const receivedAt = Date.now();
    const changedAt = (age: number) => new Date(receivedAt - age);

    // Ignore hunts the user doesn't actually belong to, and puzzle IDs that
    // aren't well-formed (but still otherwise accept the report)
    const user = await MeteorUsers.findOneAsync(this.userId);
    const { huntId, puzzleId } = context;
    const hunt = huntId && user?.hunts?.includes(huntId) ? huntId : undefined;
    const puzzle = hunt && puzzleId && Id.test(puzzleId) ? puzzleId : undefined;

    await recordReport(
      { user: this.userId, connection: this.connection.id, tab },
      {
        context: { hunt, puzzle, changedAt: changedAt(context.age) },
        signals: Object.fromEntries(
          AttentionStateSignal.options.map((signal) => {
            const { value, age } = signals[signal];
            return [signal, { value, changedAt: changedAt(age) }];
          }),
        ) as AttentionReport["signals"],
      },
    );
  },
});
