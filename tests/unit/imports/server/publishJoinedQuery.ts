import type { Meteor, Subscription } from "meteor/meteor";
import { Mongo } from "meteor/mongo";
import { Random } from "meteor/random";
import { assert } from "chai";
import Guesses from "../../../../imports/lib/models/Guesses";
import Puzzles from "../../../../imports/lib/models/Puzzles";
import Tags from "../../../../imports/lib/models/Tags";
import makeFixtureHunt from "../../../../imports/server/makeFixtureHunt";
import publishJoinedQuery from "../../../../imports/server/publishJoinedQuery";
import resetDatabase from "../../../lib/resetDatabase";
import waitForAssertion from "../../../lib/waitForAssertion";
import withWriteFence from "../../../lib/withWriteFence";

class StubSubscription implements Subscription {
  stopHooks: (() => void)[] = [];

  stopped = false;

  onStop(func: () => void): void {
    if (this.stopped) {
      func();
    } else {
      this.stopHooks.push(func);
    }
  }

  data: Map<
    string /* collection */,
    Map<string /* id */, Record<string, any> /* fields */>
  > = new Map();

  added(collection: string, id: string, fields: Record<string, any>): void {
    if (this.stopped) return;
    let collectionMap = this.data.get(collection);
    if (!collectionMap) {
      collectionMap = new Map();
      this.data.set(collection, collectionMap);
    }
    collectionMap.set(id, fields);
  }

  changed(collection: string, id: string, fields: Record<string, any>): void {
    if (this.stopped) return;
    const collectionMap = this.data.get(collection);
    if (!collectionMap) {
      throw new Error(`Collection ${collection} not found`);
    }
    const doc = collectionMap.get(id);
    if (!doc) {
      throw new Error(`Document ${id} not found in collection ${collection}`);
    }
    collectionMap.set(id, { ...doc, ...fields });
  }

  removed(collection: string, id: string): void {
    if (this.stopped) return;
    const collectionMap = this.data.get(collection);
    if (!collectionMap) {
      throw new Error(`Collection ${collection} not found`);
    }
    if (!collectionMap.delete(id)) {
      throw new Error(`Document ${id} not found in collection ${collection}`);
    }
  }

  ready() {
    /* noop */
  }

  stop() {
    this.stopped = true;
    this.stopHooks.forEach((hook) => hook());
    this.stopHooks = [];
  }

  error(_error: Error) {
    /* noop */
  }

  unblock() {
    /* noop */
  }

  userId: string | null = null;

  get connection(): Meteor.Connection {
    throw new Error("Method not implemented.");
  }
}

type TestDoc = { _id: string; active?: boolean; ref?: string; value?: number };

const Parents = new Mongo.Collection<TestDoc>("test_joined_parents");
const Children = new Mongo.Collection<TestDoc>("test_joined_children");

// Wraps a collection so that tests can hold back the observer for a single
// document, and can check which observers are still running
class ControlledModel {
  _docType!: TestDoc;

  name: string;

  running: string[] = [];

  private holds = new Map<string, Promise<void>>();

  private collection: Mongo.Collection<TestDoc>;

  constructor(collection: Mongo.Collection<TestDoc>) {
    this.collection = collection;
    this.name = collection._name;
  }

  hold(id: string) {
    const { promise, resolve } = Promise.withResolvers<void>();
    this.holds.set(id, promise);
    return resolve;
  }

  find = ((selector: any, options: any) => ({
    observeChangesAsync: async (callbacks: any) => {
      const key = typeof selector === "string" ? selector : "query";
      await this.holds.get(key);
      const handle = await this.collection
        .find(selector, options)
        .observeChangesAsync(callbacks);
      this.running.push(key);
      return {
        stop: () => {
          this.running.splice(this.running.indexOf(key), 1);
          return handle.stop();
        },
      };
    },
  })) as unknown as Mongo.Collection<TestDoc>["find"];
}

describe("publishJoinedQuery", function () {
  // Stop observers per-test: a leftover observer would share its multiplexer
  // with a later test's identical query, seeding it from a cache that can lag
  // the beforeEach writes rather than from a fresh fetch.
  let stopFns: (() => void)[] = [];
  afterEach(function () {
    stopFns.forEach((fn) => {
      fn();
    });
    stopFns = [];
  });

  beforeEach(async function () {
    await resetDatabase("publishJoinedQuery");
    await makeFixtureHunt(Random.id());
  });

  it("can follow a string foreign key", async function () {
    const sub = new StubSubscription();
    stopFns.push(() => sub.stop());

    const guessId = "obeeKs3ZEkBe3ykeg";
    const puzzleId = "fXchzrh8X9EoSZu6k";

    await publishJoinedQuery(
      sub,
      {
        model: Guesses,
        foreignKeys: [
          {
            field: "puzzle",
            join: {
              model: Puzzles,
            },
          },
        ],
      },
      { _id: guessId },
    );

    assert.sameMembers([...sub.data.keys()], [Puzzles.name, Guesses.name]);

    const guessCollection = sub.data.get(Guesses.name)!;
    assert.sameMembers([...guessCollection.keys()], [guessId]);

    const puzzleCollection = sub.data.get(Puzzles.name)!;
    assert.sameMembers([...puzzleCollection.keys()], [puzzleId]);
  });

  it("can follow an array foreign key", async function () {
    const sub = new StubSubscription();
    stopFns.push(() => sub.stop());

    const puzzleId = "fXchzrh8X9EoSZu6k";
    const tagIds = ["o5JdfTizW4tGwhRnP", "QeJLufdCqv7rMSSbS"];

    await publishJoinedQuery(
      sub,
      {
        model: Puzzles,
        foreignKeys: [
          {
            field: "tags",
            join: {
              model: Tags,
            },
          },
        ],
      },
      { _id: puzzleId },
    );

    assert.sameMembers([...sub.data.keys()], [Puzzles.name, Tags.name]);

    const puzzleCollection = sub.data.get(Puzzles.name)!;
    assert.sameMembers([...puzzleCollection.keys()], [puzzleId]);

    const tagCollection = sub.data.get(Tags.name)!;
    assert.sameMembers([...tagCollection.keys()], tagIds);
  });

  it("updates if foreign keys change", async function () {
    const sub = new StubSubscription();
    stopFns.push(() => sub.stop());

    const puzzleId = "fXchzrh8X9EoSZu6k";
    const newTagIds = ["NwhNGo64jRs384HwN", "27YauwyRpL6yMsCef"];

    await publishJoinedQuery(
      sub,
      {
        model: Puzzles,
        foreignKeys: [
          {
            field: "tags",
            join: {
              model: Tags,
            },
          },
        ],
      },
      { _id: puzzleId },
    );

    await withWriteFence(async () => {
      await Puzzles.updateAsync(puzzleId, { $set: { tags: newTagIds } });
    });

    assert.sameMembers([...sub.data.keys()], [Puzzles.name, Tags.name]);

    const puzzleCollection = sub.data.get(Puzzles.name)!;
    assert.sameMembers([...puzzleCollection.keys()], [puzzleId]);

    const tagCollection = sub.data.get(Tags.name)!;

    // The fence guarantees our observer saw the update, but the sub picks up
    // the new foreign keys through promise chains that run their own mongo
    // queries, so poll until the join converges.
    await waitForAssertion(() => {
      assert.sameMembers([...tagCollection.keys()], newTagIds);
    });
  });

  describe("while a joined document is still loading", function () {
    let sub: StubSubscription;
    let parents: ControlledModel;
    let children: ControlledModel;
    let added: string[];

    beforeEach(async function () {
      sub = new StubSubscription();
      added = [];
      const originalAdded = sub.added.bind(sub);
      sub.added = (collection, id, fields) => {
        added.push(id);
        originalAdded(collection, id, fields);
      };
      stopFns.push(() => sub.stop());
      parents = new ControlledModel(Parents);
      children = new ControlledModel(Children);
      await Children.insertAsync({ _id: "a" });
      await Children.insertAsync({ _id: "b" });
      await Parents.insertAsync({ _id: "p", active: true, ref: "a", value: 1 });
    });

    const publish = () =>
      publishJoinedQuery(
        sub,
        {
          model: parents,
          foreignKeys: [{ field: "ref", join: { model: children } }],
        },
        { active: true },
      );

    const updateParent = (modifier: Mongo.Modifier<TestDoc>) =>
      withWriteFence(async () => {
        await Parents.updateAsync("p", modifier);
      });

    const published = (model: ControlledModel) =>
      Object.fromEntries(sub.data.get(model.name) ?? []);

    const parentObserverRunning = () =>
      waitForAssertion(() => assert.include(parents.running, "p"));

    it("applies changes after publishing the original document", async function () {
      const release = children.hold("a");
      const ready = publish();
      await parentObserverRunning();

      await updateParent({ $set: { value: 2 } });
      release();
      await ready;

      await waitForAssertion(() =>
        assert.deepEqual(published(parents), {
          p: { active: true, ref: "a", value: 2 },
        }),
      );
    });

    it("doesn't publish a document that has since left the query", async function () {
      const release = children.hold("a");
      const ready = publish();
      await parentObserverRunning();

      await updateParent({ $set: { active: false } });
      release();
      await ready;

      await waitForAssertion(() => {
        assert.deepEqual(published(parents), {});
        assert.deepEqual(published(children), {});
        assert.deepEqual(parents.running, ["query"]);
        assert.deepEqual(children.running, []);
      });
    });

    it("applies foreign key changes in order", async function () {
      const release = children.hold("b");
      await publish();

      await updateParent({ $set: { ref: "b" } });
      await updateParent({ $set: { ref: "a" } });
      release();

      await waitForAssertion(() => {
        assert.include(added, "b");
        assert.deepEqual(children.running, ["a"]);
        assert.deepEqual(published(children), { a: {} });
        assert.equal(published(parents).p?.ref, "a");
      });
    });

    it("holds back every document that references it", async function () {
      await Parents.insertAsync({ _id: "q", active: true, ref: "a" });
      const release = children.hold("a");
      const ready = publish();
      await waitForAssertion(() =>
        assert.includeMembers(parents.running, ["p", "q"]),
      );

      release();
      await ready;

      assert.equal(added[0], "a");
      assert.sameMembers(added, ["a", "p", "q"]);
    });

    it("leaves no observers running if stopped", async function () {
      const release = parents.hold("p");
      const ready = publish();
      await waitForAssertion(() => assert.include(parents.running, "query"));

      sub.stop();
      release();
      await ready;

      await waitForAssertion(() => {
        assert.deepEqual(parents.running, []);
        assert.deepEqual(children.running, []);
      });
    });
  });

  it("becomes ready when documents reference each other", async function () {
    const sub = new StubSubscription();
    stopFns.push(() => sub.stop());
    const parents = new ControlledModel(Parents);
    await Parents.insertAsync({ _id: "self", active: true, ref: "self" });
    await Parents.insertAsync({ _id: "x", active: true, ref: "y" });
    await Parents.insertAsync({ _id: "y", active: true, ref: "x" });

    await publishJoinedQuery(
      sub,
      {
        model: parents,
        foreignKeys: [{ field: "ref", join: { model: parents } }],
      },
      { active: true },
    );

    assert.sameMembers(
      [...sub.data.get(parents.name)!.keys()],
      ["self", "x", "y"],
    );
  });
});
