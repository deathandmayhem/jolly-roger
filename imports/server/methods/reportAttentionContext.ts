import { check, Match } from "meteor/check";
import MeteorUsers from "../../lib/models/MeteorUsers";
import { Id } from "../../lib/typedModel/regexes";
import reportAttentionContext from "../../methods/reportAttentionContext";
import { reportContext } from "../attentionLog";
import defineMethod from "./defineMethod";

defineMethod(reportAttentionContext, {
  validate(arg) {
    check(arg, {
      tab: Match.Where(
        (t: unknown): t is string => typeof t === "string" && Id.test(t),
      ),
      huntId: Match.Optional(String),
      puzzleId: Match.Optional(String),
      dedupKey: Match.Where(
        (k: unknown): k is string =>
          typeof k === "string" && k.length > 0 && k.length <= 128,
      ),
    });
    return arg;
  },

  async run({ tab, huntId, puzzleId, dedupKey }) {
    if (!this.userId || !this.connection) {
      return;
    }

    // Ignore hunts the user doesn't actually belong to, and puzzle IDs that
    // aren't well-formed (but still otherwise accept the report)
    const user = await MeteorUsers.findOneAsync(this.userId);
    const hunt = huntId && user?.hunts?.includes(huntId) ? huntId : undefined;
    const puzzle = hunt && puzzleId && Id.test(puzzleId) ? puzzleId : undefined;

    // Meteor runs methods in order (without this.unblock()) so prevent handling
    // other method calls (e.g. individual signals) until we know that context
    // has been captured.
    await reportContext(
      { user: this.userId, connection: this.connection.id, tab },
      { hunt, puzzle },
      dedupKey,
    );
  },
});
