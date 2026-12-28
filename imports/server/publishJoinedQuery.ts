import { isDeepStrictEqual } from "node:util";
import type { Subscription } from "meteor/meteor";
import { Meteor } from "meteor/meteor";
import { Mongo } from "meteor/mongo";
import Logger from "../Logger";
import type { StrictSelector } from "../lib/typedModel/ValidateSelector";

type Projection<T> = Partial<Record<keyof T, 0 | 1>>;

// Sadly, this type declaration doesn't do us much good beyond the first level.
// The PublishSpec<any> doesn't trigger inference, but is actually treated as
// "any", meaning that second-and-beyond level fields are more or less
// unconstrained. I think that to do better, we'd have to somehow materialize
// the types of the subsequent levels in the generic parameters to PublishSpec,
// effectively building the tree in the generic parameters. I'm not entirely
// sure how to actually do that.
export type PublishSpec<T extends { _id: string }> = {
  model:
    | Mongo.Collection<T>
    | {
        _docType: T;
        name: string;
        find: Mongo.Collection<T>["find"];
        findAllowingDeleted?: Mongo.Collection<T>["find"];
      };
  allowDeleted?: boolean;
  projection?: Projection<T>;
  foreignKeys?: {
    field: keyof T & string;
    join: PublishSpec<any>;
  }[];
  lingerTime?: number;
};

function modelName(model: Mongo.Collection<any> | { name: string }) {
  return model instanceof Mongo.Collection ? model._name : model.name;
}

class RefCountedJoinedObjectObserverMap<T extends { _id: string }> {
  sub: Subscription;

  subscribers: Map<
    string,
    { refCount: number; subscriber: JoinedObjectObserver<T> }
  > = new Map();

  spec: PublishSpec<T>;

  observers: Map<string, RefCountedJoinedObjectObserverMap<any>>;

  stopped = false;

  constructor(
    sub: Subscription,
    spec: PublishSpec<T>,
    observers: Map<string, RefCountedJoinedObjectObserverMap<any>>,
  ) {
    this.sub = sub;
    this.spec = spec;
    this.observers = observers;
  }

  // Takes the reference synchronously. The caller should wait for the returned
  // observer to be ready before publishing anything that refers to it.
  incref(id: string): JoinedObjectObserver<T> | undefined {
    // Queries that were still starting when we shut down can report results
    // afterwards
    if (this.stopped) {
      return undefined;
    }

    const record = this.subscribers.get(id);
    if (record) {
      record.refCount += 1;
      return record.subscriber;
    }

    const subscriber = new JoinedObjectObserver(
      this.sub,
      this.spec,
      id,
      this.observers,
    );
    this.subscribers.set(id, { refCount: 1, subscriber });
    return subscriber;
  }

  decref(id: string) {
    const record = this.subscribers.get(id);
    if (!record) {
      return;
    }
    record.refCount -= 1;
    if (record.refCount <= 0) {
      record.subscriber.destroy();
      this.subscribers.delete(id);
    }
  }

  shutdown() {
    this.stopped = true;
    this.subscribers.forEach((v) => v.subscriber.destroy());
    this.subscribers = new Map();
  }
}

const finder = (
  model: PublishSpec<any>["model"],
  allowDeleted: boolean | undefined,
) => {
  return allowDeleted &&
    "findAllowingDeleted" in model &&
    typeof model.findAllowingDeleted === "function"
    ? model.findAllowingDeleted.bind(model)
    : model.find.bind(model);
};

const toIds = (val: unknown): string[] => {
  if (!val) {
    return [];
  }
  return (Array.isArray(val) ? val : [val]) as string[];
};

// Publishes a single document, along with everything its foreign keys refer to.
//
// Before publishing a new foreign key we wait for the document it refers to, and
// Meteor doesn't wait for us before delivering the next event. To keep things
// consistent:
//
// - Events run one at a time, in the order we receive them.
// - `refs` is updated synchronously with incref, so that destroy() can release
//   references that we're still waiting on.
class JoinedObjectObserver<T extends { _id: string }> {
  sub: Subscription;

  id: string;

  modelName: string;

  foreignKeys: NonNullable<PublishSpec<T>["foreignKeys"]>;

  watcherPromise: Promise<Meteor.LiveQueryHandle>;

  // Resolves once the document and everything it refers to has been published.
  // Never rejects, since errors are reported to the subscription.
  ready: Promise<void>;

  exists = false;

  destroyed = false;

  observers: Map<string, RefCountedJoinedObjectObserverMap<any>>;

  // The references we currently hold, by foreign key field name
  refs: Map<string, string[]> = new Map();

  events: Promise<void> = Promise.resolve();

  waitingOn: Set<JoinedObjectObserver<any>> = new Set();

  constructor(
    sub: Subscription,
    spec: PublishSpec<T>,
    id: string,
    observers: Map<string, RefCountedJoinedObjectObserverMap<any>>,
  ) {
    const { model, allowDeleted, projection, foreignKeys } = spec;

    this.sub = sub;
    this.id = id;
    this.modelName = modelName(model);
    this.foreignKeys = foreignKeys ?? [];
    this.observers = observers;

    this.watcherPromise = finder(model, allowDeleted)(id, {
      projection: projection as Mongo.FieldSpecifier,
    }).observeChangesAsync({
      added: (_, fields) => {
        this.enqueue(() =>
          this.updateRefs(fields, () => {
            this.sub.added(this.modelName, id, fields);
            this.exists = true;
          }),
        );
      },
      changed: (_, fields) => {
        this.enqueue(() =>
          this.updateRefs(fields, () => {
            this.sub.changed(this.modelName, id, fields);
          }),
        );
      },
      removed: (_) => {
        this.enqueue(() => this.unpublish());
      },
    });
    this.ready = this.watcherPromise.then(
      // The initial added() has been enqueued by the time the watcher resolves
      () => this.events,
      (error) => this.reportError(error),
    );
  }

  reportError(error: Error) {
    Logger.error("JoinedObjectObserver error", {
      error,
      model: this.modelName,
      id: this.id,
    });
    this.sub.error(error);
  }

  enqueue(event: () => void | Promise<void>) {
    this.events = this.events
      .then(() => (this.destroyed ? undefined : event()))
      .catch((error) => this.reportError(error));
  }

  // Takes references to any new foreign key values, calls publish once they've
  // been published, and then releases the values they replaced.
  async updateRefs(fields: Partial<T>, publish: () => void) {
    const added: JoinedObjectObserver<any>[] = [];
    const replaced: (() => void)[] = [];
    this.foreignKeys.forEach(({ field, join }) => {
      // Fields that didn't change are absent, but fields that were removed are
      // present and undefined
      if (!Object.hasOwn(fields, field)) {
        return;
      }

      const observer = this.observers.get(modelName(join.model))!;
      const oldIds = this.refs.get(field) ?? [];
      const newIds = toIds(fields[field]);
      newIds.forEach((id) => {
        const subscriber = observer.incref(id);
        if (subscriber) {
          added.push(subscriber);
        }
      });
      this.refs.set(field, newIds);

      replaced.push(() => {
        if (join.lingerTime !== undefined) {
          Meteor.setTimeout(() => {
            oldIds.forEach((id) => observer.decref(id));
          }, join.lingerTime);
        } else {
          oldIds.forEach((id) => observer.decref(id));
        }
      });
    });

    await this.waitFor(added);

    if (!this.destroyed) {
      publish();
    }
    replaced.forEach((release) => release());
  }

  async waitFor(others: JoinedObjectObserver<any>[]) {
    // Documents can refer to each other in a cycle, and would deadlock if they
    // all waited
    const waits = others.filter((other) => !other.isWaitingOn(this));
    this.waitingOn = new Set(waits);
    await Promise.all(waits.map((other) => other.ready));
    this.waitingOn.clear();
  }

  isWaitingOn(other: JoinedObjectObserver<any>): boolean {
    return (
      this === other || [...this.waitingOn].some((o) => o.isWaitingOn(other))
    );
  }

  unpublish() {
    // remove the object first, then decref its foreign keys
    if (this.exists) {
      this.sub.removed(this.modelName, this.id);
      this.exists = false;
    }
    const { refs } = this;
    this.refs = new Map();
    this.foreignKeys.forEach(({ field, join }) => {
      const observer = this.observers.get(modelName(join.model))!;
      refs.get(field)?.forEach((id) => observer.decref(id));
    });
  }

  destroy() {
    this.destroyed = true;
    void this.watcherPromise.then(
      (watcher) => {
        watcher.stop();
      },
      () => {
        // already reported by this.ready
      },
    );
    this.unpublish();
  }
}

const validateSpec = (spec: PublishSpec<any>) => {
  const { model, allowDeleted, projection, foreignKeys } = spec;
  if (projection && foreignKeys?.some(({ field }) => !projection[field])) {
    throw new Error(
      `JoinPublisher: projection for model ${modelName(
        model,
      )} must include all foreign keys`,
    );
  }

  if (allowDeleted && !("findAllowingDeleted" in model)) {
    throw new Error(
      `JoinPublisher: model ${modelName(model)} does not support soft deletion`,
    );
  }

  foreignKeys?.forEach(({ join }) => {
    validateSpec(join);
  });
};

const addObservers = (
  sub: Subscription,
  spec: PublishSpec<any>,
  observers: Map<string, RefCountedJoinedObjectObserverMap<any>>,
  projections: Map<string, Projection<any> | undefined> = new Map(),
) => {
  const { model, projection, foreignKeys } = spec;
  if (
    projections.has(modelName(model)) &&
    !isDeepStrictEqual(projections.get(modelName(model)), projection)
  ) {
    throw new Error(
      `JoinPublisher: different projections specified for same model ${modelName(
        model,
      )}`,
    );
  }
  projections.set(modelName(model), projection);

  if (!observers.has(modelName(model))) {
    observers.set(
      modelName(model),
      new RefCountedJoinedObjectObserverMap(sub, spec, observers),
    );
  }

  foreignKeys?.forEach(({ join }) => {
    addObservers(sub, join, observers, projections);
  });
};

// We observe every joined document separately. If you expect to publish most of
// a joined collection anyway (e.g. all of a hunt's puzzles), use a plain cursor.
export default async function publishJoinedQuery<T extends { _id: string }>(
  sub: Subscription,
  spec: PublishSpec<T>,
  query: StrictSelector<T>,
): Promise<void> {
  validateSpec(spec);

  const observers = new Map<string, RefCountedJoinedObjectObserverMap<any>>();
  addObservers(sub, spec, observers);
  sub.onStop(() => observers.forEach((v) => v.shutdown()));

  const { model, allowDeleted } = spec;
  const name = modelName(model);

  const observer = observers.get(name)!;

  const initial: Promise<void>[] = [];
  let ready = false;
  const watcher = await finder(model, allowDeleted)(query, {
    projection: { _id: 1 },
  }).observeChangesAsync({
    added: (id) => {
      const subscriber = observer.incref(id);
      if (subscriber && !ready) {
        initial.push(subscriber.ready);
      }
    },
    removed: (id) => {
      if (spec.lingerTime !== undefined) {
        Meteor.setTimeout(() => {
          observer.decref(id);
        }, spec.lingerTime);
      } else {
        observer.decref(id);
      }
    },
  });
  ready = true;
  sub.onStop(() => watcher.stop());
  await Promise.all(initial);
}
