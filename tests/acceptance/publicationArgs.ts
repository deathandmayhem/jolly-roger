import { Meteor } from "meteor/meteor";
import { assert } from "chai";
import z from "zod";
import mediasoupProducer from "../../imports/lib/publications/mediasoupProducer";
import TypedPublication from "../../imports/lib/publications/TypedPublication";
import resetDatabase from "../lib/resetDatabase";

const refusedQuery = new TypedPublication(
  "test.publications.publicationArgs.refusedQuery",
  z.tuple([]),
);
const refusedAction = new TypedPublication(
  "test.publications.publicationArgs.refusedAction",
  z.tuple([]),
);

if (Meteor.isServer) {
  const { loggedIn }: typeof import("../../imports/server/access") =
    require("../../imports/server/access");
  const definePublication: typeof import("../../imports/server/publications/definePublication").default =
    require("../../imports/server/publications/definePublication").default;

  const run = () => {
    throw new Meteor.Error(500, "This should have been refused");
  };
  definePublication(refusedQuery, { access: loggedIn, run });
  definePublication(refusedAction, {
    access: loggedIn,
    hasSideEffects: true,
    run,
  });
}

if (Meteor.isClient) {
  const typedSubscribe = require("../../imports/client/typedSubscribe")
    .default as typeof import("../../imports/client/typedSubscribe").default;

  describe("publication arguments", function () {
    before(async function () {
      await resetDatabase("publication arguments");
    });

    it("validates arguments before checking for a login", async function () {
      const args = {
        transportId: "t",
        trackId: "track",
        kind: "audio" as const,
        rtpParameters: "{}",
        paused: true,
      };
      await assert.isRejected(
        // @ts-expect-error deliberately invalid
        typedSubscribe.async(mediasoupProducer, { ...args, kind: "screen" }),
        /Invalid arguments to publication Mediasoup.publications.producer/,
      );
      await assert.isRejected(
        typedSubscribe.async(mediasoupProducer, args),
        /Not logged in/,
      );
    });

    it("only reports a refusal if subscribing has side effects", async function () {
      await typedSubscribe.async(refusedQuery);
      await assert.isRejected(
        typedSubscribe.async(refusedAction),
        /Not logged in/,
      );
    });
  });

  describe("custom login options", function () {
    it("rejects malformed credentials", async function () {
      await assert.isRejected(
        Meteor.callAsync("login", {
          isJrLogin: true,
          googleCredentials: { key: "key" },
        }),
        /Invalid login options/,
      );
    });
  });
}
