import { Random } from "meteor/random";
import { assert } from "chai";
import { z } from "zod";
import { nonEmptyString } from "../../../../imports/lib/typedModel/customTypes";
import SoftDeletedModel from "../../../../imports/lib/typedModel/SoftDeletedModel";

describe("SoftDeletedModel", function () {
  const model = new SoftDeletedModel(
    `test_schema_${Random.id()}`,
    z.object({ name: nonEmptyString }),
  );
  let live: string;
  let deleted: string;

  this.beforeAll(async function () {
    live = await model.insertAsync({ name: "same" });
    deleted = await model.insertAsync({ name: "same" });
    await model.destroyAsync(deleted);
  });

  this.afterAll(async function () {
    await model.collection.dropCollectionAsync();
  });

  const ids = async (cursor: { fetchAsync(): Promise<{ _id: string }[]> }) =>
    (await cursor.fetchAsync()).map(({ _id }) => _id).toSorted();

  it("only finds records that aren't deleted by default", async function () {
    assert.deepEqual(await ids(model.find()), [live]);
    assert.deepEqual(await ids(model.find({ name: "same" })), [live]);
    assert.equal((await model.findOneAsync({ name: "same" }))?._id, live);
    assert.equal((await model.findOneAsync(live))?._id, live);
    assert.isUndefined(await model.findOneAsync(deleted));
  });

  it("can find deleted records", async function () {
    const both = [live, deleted].toSorted();
    assert.deepEqual(await ids(model.findAllowingDeleted()), both);
    assert.deepEqual(
      await ids(model.findAllowingDeleted({ name: "same" })),
      both,
    );
    assert.equal(
      (await model.findOneAllowingDeletedAsync(deleted))?._id,
      deleted,
    );
    assert.deepEqual(await ids(model.findDeleted()), [deleted]);
    assert.equal((await model.findOneDeletedAsync({}))?._id, deleted);
    assert.isUndefined(await model.findOneDeletedAsync(live));
  });

  it("always includes the deleted field in projections", async function () {
    assert.deepEqual(
      await model.findOneAsync(live, { projection: { name: 1 } }),
      { _id: live, name: "same", deleted: false },
    );
  });
});
