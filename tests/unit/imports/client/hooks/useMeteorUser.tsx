import { Meteor } from "meteor/meteor";
import { Mongo } from "meteor/mongo";
import { act, cleanup, render } from "@testing-library/react";
import { assert } from "chai";
import sinon from "sinon";
import {
  MeteorUserProvider,
  useMeteorUser,
  useMeteorUserId,
} from "../../../../../imports/client/hooks/useMeteorUser";

describe("useMeteorUser", function () {
  let users: Mongo.Collection<Meteor.User>;
  let names: (string | undefined)[];
  let ids: string[];

  const ShowUser = () => {
    names.push(useMeteorUser().displayName);
    return null;
  };
  const ShowUserId = () => {
    ids.push(useMeteorUserId());
    return null;
  };

  beforeEach(async function () {
    users = new Mongo.Collection<Meteor.User>(null);
    names = [];
    ids = [];
    sinon.stub(Meteor, "user").callsFake(() => users.findOne() ?? null);
    await users.insertAsync({
      _id: "u1",
      displayName: "before",
    });
  });

  afterEach(function () {
    cleanup();
    sinon.restore();
  });

  const renderBoth = () => {
    render(
      <MeteorUserProvider>
        <ShowUser />
        <ShowUserId />
      </MeteorUserProvider>,
    );
    assert.include(names, "before");
    assert.include(ids, "u1");
    names = [];
    ids = [];
  };

  it("only rerenders users of the ID when the ID changes", async function () {
    renderBoth();
    await act(async () => {
      await users.updateAsync("u1", { $set: { displayName: "after" } });
    });
    assert.include(names, "after");
    assert.isEmpty(ids);
  });

  it("unmounts descendants on logout without rendering them", async function () {
    renderBoth();
    await act(async () => {
      await users.removeAsync("u1");
    });
    assert.isEmpty(names);
    assert.isEmpty(ids);
  });
});
