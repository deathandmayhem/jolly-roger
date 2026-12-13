import { Mongo } from "meteor/mongo";
import { act, cleanup, renderHook } from "@testing-library/react";
import { assert } from "chai";
import { useEffect, useLayoutEffect } from "react";
import useObservedFind from "../../../../../imports/client/hooks/useObservedFind";

type Doc = { _id: string; group: string; rank: number };

describe("useObservedFind", function () {
  let collection: Mongo.Collection<Doc>;

  const renderObservedFind = (initialGroup: string) =>
    renderHook(
      ({ group }: { group: string }) =>
        useObservedFind(
          () => collection.find({ group }, { sort: { rank: 1 } }),
          [group],
        ),
      { initialProps: { group: initialGroup } },
    );
  const ids = (docs: Doc[]) => docs.map((d) => d._id);

  beforeEach(function () {
    collection = new Mongo.Collection<Doc>(null);
  });

  afterEach(function () {
    cleanup();
  });

  it("has the documents when effects run", async function () {
    await collection.insertAsync({ _id: "a", group: "x", rank: 1 });
    await collection.insertAsync({ _id: "b", group: "y", rank: 1 });
    const seen: string[][] = [];
    const { rerender } = renderHook(
      ({ group }: { group: string }) => {
        const docs = useObservedFind(() => collection.find({ group }), [group]);
        useEffect(() => {
          seen.push(ids(docs));
        }, [docs]);
      },
      { initialProps: { group: "x" } },
    );
    rerender({ group: "y" });
    // StrictMode runs effects twice when they mount
    assert.deepEqual(seen, [["a"], ["a"], ["b"]]);
  });

  it("picks up changes between render and effect", async function () {
    await collection.insertAsync({ _id: "a", group: "x", rank: 1 });
    const { result } = renderHook(() => {
      useLayoutEffect(() => {
        if (!collection.findOne("b")) {
          void collection.insertAsync({ _id: "b", group: "x", rank: 2 });
        }
      }, []);
      return useObservedFind(
        () => collection.find({ group: "x" }, { sort: { rank: 1 } }),
        [],
      );
    });
    assert.deepEqual(ids(result.current), ["a", "b"]);

    await act(() => collection.insertAsync({ _id: "c", group: "x", rank: 0 }));
    assert.deepEqual(ids(result.current), ["c", "a", "b"]);
  });

  it("follows changes and reuses unchanged documents", async function () {
    await collection.insertAsync({ _id: "a", group: "x", rank: 1 });
    await collection.insertAsync({ _id: "c", group: "x", rank: 3 });
    const { result } = renderObservedFind("x");
    assert.deepEqual(ids(result.current), ["a", "c"]);
    const a = result.current[0];

    await act(() => collection.insertAsync({ _id: "b", group: "x", rank: 2 }));
    assert.deepEqual(ids(result.current), ["a", "b", "c"]);
    assert.strictEqual(result.current[0], a);

    await act(() => collection.updateAsync("c", { $set: { rank: 0 } }));
    assert.deepEqual(ids(result.current), ["c", "a", "b"]);
    assert.strictEqual(result.current[1], a);

    await act(() => collection.removeAsync("b"));
    assert.deepEqual(ids(result.current), ["c", "a"]);
  });

  it("follows only the new cursor after deps change", async function () {
    await collection.insertAsync({ _id: "a", group: "x", rank: 1 });
    await collection.insertAsync({ _id: "b", group: "y", rank: 1 });
    const { result, rerender } = renderObservedFind("x");
    rerender({ group: "y" });
    assert.deepEqual(ids(result.current), ["b"]);

    await act(() => collection.insertAsync({ _id: "c", group: "x", rank: 2 }));
    assert.deepEqual(ids(result.current), ["b"]);

    await act(() => collection.insertAsync({ _id: "d", group: "y", rank: 2 }));
    assert.deepEqual(ids(result.current), ["b", "d"]);
  });
});
