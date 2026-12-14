import { EJSON } from "meteor/ejson";
import type { Mongo } from "meteor/mongo";
import type { DependencyList } from "react";
import { useMemo, useSyncExternalStore } from "react";

type Store<T> = {
  subscribe: (onChange: () => void) => () => void;
  getSnapshot: () => T[] | undefined;
};

const noCursorStore: Store<never> = {
  subscribe: () => () => undefined,
  getSnapshot: () => undefined,
};

function cursorStore<T>(cursor: Mongo.Cursor<T>): Store<T> {
  let docs = cursor.fetch();

  return {
    getSnapshot: () => docs,
    subscribe: (onChange) => {
      const publish = (next: T[]) => {
        docs = next;
        onChange();
      };

      // observe() reports its starting results before returning, and later
      // callbacks are relative to those, so we collect them in `baseline`. If
      // nothing changed since we fetched `docs`, we apply the callbacks to
      // `docs` directly and keep its objects; otherwise we swap `baseline` in.
      const baseline: T[] = [];
      let live = false;
      const handle = cursor.observe({
        addedAt(doc, atIndex) {
          if (live) {
            publish(docs.toSpliced(atIndex, 0, doc));
          } else {
            baseline.splice(atIndex, 0, doc);
          }
        },
        changedAt(doc, _oldDoc, atIndex) {
          publish(docs.with(atIndex, doc));
        },
        removedAt(_oldDoc, atIndex) {
          publish(docs.toSpliced(atIndex, 1));
        },
        movedTo(_doc, fromIndex, toIndex) {
          // minimongo passes a fresh copy; reuse ours to keep its identity
          const doc = docs[fromIndex]!;
          publish(docs.toSpliced(fromIndex, 1).toSpliced(toIndex, 0, doc));
        },
      });
      live = true;

      // EJSON.equals isn't typed to take a bare array
      if (!EJSON.equals({ docs }, { docs: baseline })) {
        publish(baseline);
      }

      return () => handle.stop();
    },
  };
}

// Returns the cursor's results, like `useTracker(() => cursor.fetch())` does
// (including on the first render). Unlike useTracker, a document that hasn't
// changed generally keeps the same object, so memoized components can skip
// re-rendering.
function useObservedFind<T>(
  factory: () => Mongo.Cursor<T>,
  deps: DependencyList,
): T[];
function useObservedFind<T>(
  factory: () => Mongo.Cursor<T> | undefined,
  deps: DependencyList,
): T[] | undefined;
function useObservedFind<T>(
  factory: () => Mongo.Cursor<T> | undefined,
  deps: DependencyList,
): T[] | undefined {
  // oxlint-disable-next-line react/exhaustive-deps, react/use-memo -- checked at call sites via additionalHooks
  const cursor = useMemo(factory, deps);
  const store = useMemo(
    () => (cursor ? cursorStore(cursor) : noCursorStore),
    [cursor],
  );
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}

export default useObservedFind;
