import type { Mongo } from "meteor/mongo";
import { Random } from "meteor/random";
import ChatMessages from "../lib/models/ChatMessages";
import DocumentActivities from "../lib/models/DocumentActivities";
import type { EngagementSignalType } from "../lib/models/EngagementRollups";
import EngagementRollups, {
  EngagementSignal,
} from "../lib/models/EngagementRollups";
import Guesses from "../lib/models/Guesses";
import CallActivities from "./models/CallActivities";

export async function recordEngagement({
  user,
  hunt,
  puzzle,
  signal,
  at,
  increment,
}: {
  user: string;
  hunt: string;
  puzzle: string;
  signal: EngagementSignalType;
  at: Date;
  increment: boolean;
}) {
  // Meteor applies an upsert's modifier with Minimongo before sending it to
  // Mongo, and Minimongo's $max only accepts numbers.
  await EngagementRollups.collection.rawCollection().updateOne(
    { user, puzzle },
    {
      $max: { [`last.${signal}`]: at, lastActivity: at },
      $inc: { [`count.${signal}`]: increment ? 1 : 0 },
      $setOnInsert: { _id: Random.id(), hunt },
    },
    { upsert: true },
  );
}

const SOURCES: Record<
  EngagementSignalType,
  {
    collection: Mongo.Collection<any>;
    userField: string;
    puzzleField: string;
    timeField: string;
  }
> = {
  chat: {
    collection: ChatMessages.collection,
    userField: "sender",
    puzzleField: "puzzle",
    timeField: "timestamp",
  },
  guess: {
    collection: Guesses.collection,
    userField: "createdBy",
    puzzleField: "puzzle",
    timeField: "createdAt",
  },
  docEdit: {
    collection: DocumentActivities.collection,
    userField: "user",
    puzzleField: "puzzle",
    timeField: "ts",
  },
  call: {
    collection: CallActivities.collection,
    userField: "user",
    puzzleField: "call",
    timeField: "ts",
  },
};

const REBUILD_BATCH_SIZE = 1000;

type RebuiltGroup = {
  _id: { user: string; puzzle: string };
  hunt: string;
  last: Date;
  count: number;
};

async function writeRebuiltGroups(
  signal: EngagementSignalType,
  groups: RebuiltGroup[],
) {
  await EngagementRollups.collection.rawCollection().bulkWrite(
    groups.map(({ _id, hunt, last, count }) => ({
      updateOne: {
        filter: { user: _id.user, puzzle: _id.puzzle },
        update: {
          $max: { [`last.${signal}`]: last, lastActivity: last },
          $set: { [`count.${signal}`]: count },
          $setOnInsert: { _id: Random.id(), hunt },
        },
        upsert: true,
      },
    })),
  );
}

export async function rebuildEngagementRollup(filter: { user?: string } = {}) {
  for (const signal of EngagementSignal.options) {
    const { collection, userField, puzzleField, timeField } = SOURCES[signal];
    const groups = collection.rawCollection().aggregate<RebuiltGroup>(
      [
        { $match: { [userField]: filter.user ?? { $type: "string" } } },
        {
          $group: {
            _id: { user: `$${userField}`, puzzle: `$${puzzleField}` },
            hunt: { $first: "$hunt" },
            last: { $max: `$${timeField}` },
            count: { $sum: 1 },
          },
        },
      ],
      { allowDiskUse: true },
    );
    let batch: RebuiltGroup[] = [];
    for await (const group of groups) {
      batch.push(group);
      if (batch.length === REBUILD_BATCH_SIZE) {
        await writeRebuiltGroups(signal, batch);
        batch = [];
      }
    }
    if (batch.length > 0) {
      await writeRebuiltGroups(signal, batch);
    }
  }
}
