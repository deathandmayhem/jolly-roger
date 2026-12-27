import { EJSON } from "meteor/ejson";
import type { Subscription } from "meteor/meteor";
import { Meteor } from "meteor/meteor";
import type { Mongo } from "meteor/mongo";
import type { EngagementRollupType } from "../../lib/models/EngagementRollups";
import EngagementRollups from "../../lib/models/EngagementRollups";
import type { PublishedEngagement } from "../../lib/publications/engagementForHunt";
import engagementForHunt, {
  ENGAGEMENT_COLLECTION,
} from "../../lib/publications/engagementForHunt";
import { huntMember } from "../access";
import interpretEngagement, {
  MAX_ENGAGEMENT_WINDOW_MS,
} from "../interpretEngagement";
import type { AttentionStateType } from "../models/AttentionStates";
import AttentionStates from "../models/AttentionStates";
import definePublication from "./definePublication";

const RECOMPUTE_INTERVAL_MS = 1000;

type Rollup = Pick<EngagementRollupType, "_id" | "user" | "puzzle" | "last">;

function observeInto<T extends { _id: string }>(
  cursor: Mongo.Cursor<T>,
  docs: Map<string, T>,
): Promise<Meteor.LiveQueryHandle> {
  const set = (doc: T) => {
    docs.set(doc._id, doc);
  };
  return cursor.observeAsync({
    added: set,
    changed: set,
    removed: ({ _id }) => {
      docs.delete(_id);
    },
  });
}

// Tracks every user's engagement in one hunt, shared by all of this server's
// subscriptions to that hunt
export class HuntEngagementTracker {
  private static trackers = new Map<string, HuntEngagementTracker>();

  private hunt: string;

  private sessions = new Map<string, AttentionStateType>();

  private rollups = new Map<string, Rollup>();

  private rows = new Map<string, PublishedEngagement>();

  private subscriptions = new Set<Subscription>();

  private handles: Meteor.LiveQueryHandle[] = [];

  private interval?: number;

  private startup: Promise<void>;

  private constructor(hunt: string) {
    this.hunt = hunt;
    this.startup = this.start();
  }

  static get(hunt: string): HuntEngagementTracker {
    let tracker = HuntEngagementTracker.trackers.get(hunt);
    if (!tracker) {
      tracker = new HuntEngagementTracker(hunt);
      HuntEngagementTracker.trackers.set(hunt, tracker);
    }
    return tracker;
  }

  async addSubscription(sub: Subscription): Promise<void> {
    // Subscribe before waiting, so that the tracker stops if everyone leaves
    // while it's still starting
    this.subscriptions.add(sub);
    sub.onStop(() => {
      this.subscriptions.delete(sub);
      if (this.subscriptions.size === 0) {
        HuntEngagementTracker.trackers.delete(this.hunt);
        void this.stop();
      }
    });

    await this.startup;
    this.rows.forEach((row, id) => {
      sub.added(ENGAGEMENT_COLLECTION, id, row);
    });
    sub.ready();
  }

  recompute(now = new Date()): void {
    const previous = this.rows;
    this.rows = this.computeRows(now);

    this.rows.forEach((row, id) => {
      const old = previous.get(id);
      if (!old) {
        this.subscriptions.forEach((sub) =>
          sub.added(ENGAGEMENT_COLLECTION, id, row),
        );
      } else if (!EJSON.equals(old, row)) {
        this.subscriptions.forEach((sub) =>
          sub.changed(ENGAGEMENT_COLLECTION, id, row),
        );
      }
    });
    previous.forEach((_, id) => {
      if (!this.rows.has(id)) {
        this.subscriptions.forEach((sub) =>
          sub.removed(ENGAGEMENT_COLLECTION, id),
        );
      }
    });
  }

  private async start(): Promise<void> {
    // Note that this won't update reactively, but interpretEngagement ignores
    // engagement that's too old
    const cutoff = new Date(Date.now() - MAX_ENGAGEMENT_WINDOW_MS);
    // Wait for both even if one fails, so that stop() has every handle
    const results = await Promise.allSettled([
      observeInto(AttentionStates.find({ hunt: this.hunt }), this.sessions),
      observeInto<Rollup>(
        EngagementRollups.find(
          { hunt: this.hunt, lastActivity: { $gte: cutoff } },
          { projection: { user: 1, puzzle: 1, last: 1 } },
        ),
        this.rollups,
      ),
    ]);
    this.handles = results
      .filter((result) => result.status === "fulfilled")
      .map(({ value }) => value);
    const failure = results.find((result) => result.status === "rejected");
    if (failure) {
      throw failure.reason;
    }

    this.rows = this.computeRows(new Date());
    this.interval = Meteor.setInterval(
      () => this.recompute(),
      RECOMPUTE_INTERVAL_MS,
    );
  }

  private async stop(): Promise<void> {
    await Promise.allSettled([this.startup]);
    if (this.interval !== undefined) {
      Meteor.clearInterval(this.interval);
    }
    this.handles.forEach((handle) => {
      handle.stop();
    });
  }

  private computeRows(now: Date): Map<string, PublishedEngagement> {
    const sessionsByUser = Map.groupBy(
      this.sessions.values(),
      ({ user }) => user,
    );
    const rollupsByUser = Map.groupBy(
      this.rollups.values(),
      ({ user }) => user,
    );

    const rows = new Map<string, PublishedEngagement>();
    sessionsByUser.forEach((sessions, user) => {
      const statuses = interpretEngagement({
        sessions,
        rollups: rollupsByUser.get(user) ?? [],
        now,
      });
      statuses.forEach((status, puzzle) => {
        const _id = `${puzzle}/${user}`;
        rows.set(_id, { _id, hunt: this.hunt, puzzle, user, ...status });
      });
    });
    return rows;
  }
}

definePublication(engagementForHunt, {
  access: huntMember,
  async run({ huntId }) {
    await HuntEngagementTracker.get(huntId).addSubscription(this);
    return undefined;
  },
});
