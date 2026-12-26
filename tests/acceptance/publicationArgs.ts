import { Meteor } from "meteor/meteor";
import { assert } from "chai";
import mediasoupProducer from "../../imports/lib/publications/mediasoupProducer";
import resetDatabase from "../lib/resetDatabase";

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
