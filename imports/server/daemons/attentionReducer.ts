import AttentionStates from "../models/AttentionStates";
import type {
  AttentionEventType,
  AttentionTransitionType,
} from "../models/AttentionTransitions";

type FoldInput = Pick<AttentionTransitionType, "user" | "connection" | "tab"> &
  AttentionEventType;

// applyTransition needs to be idempotent and convergent - when the daemon
// restarts (or moves to a different host) it may rewind the log and re-apply
// transitions.
export async function applyTransition(t: FoldInput): Promise<void> {
  const selector = { user: t.user, connection: t.connection, tab: t.tab };

  if (t.signal === "close") {
    await AttentionStates.removeAsync(selector);
    return;
  }

  if (t.signal !== "context") {
    // Update in place, never upsert, so that a signal for a closed tab gets
    // dropped.
    await AttentionStates.updateAsync(selector, {
      $set: { [t.signal]: { value: t.value, changedAt: t.changedAt } },
    });
    return;
  }

  // A context event, so either a newly opened session or a navigation.

  const existing = await AttentionStates.findOneAsync(selector);
  if (!existing) {
    await AttentionStates.insertAsync({
      user: t.user,
      connection: t.connection,
      tab: t.tab,
      arrivedAt: t.changedAt,
      ...(t.hunt !== undefined ? { hunt: t.hunt } : {}),
      ...(t.puzzle !== undefined ? { puzzle: t.puzzle } : {}),
    });
    return;
  }

  // This is navigation. Update the context and bump arrivedAt.
  const $set: Record<string, unknown> = { arrivedAt: t.changedAt };
  const $unset: Record<string, ""> = {};
  if (t.hunt !== undefined) $set.hunt = t.hunt;
  else $unset.hunt = "";
  if (t.puzzle !== undefined) $set.puzzle = t.puzzle;
  else $unset.puzzle = "";
  await AttentionStates.updateAsync(
    selector,
    Object.keys($unset).length > 0 ? { $set, $unset } : { $set },
  );
}
