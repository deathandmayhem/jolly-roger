import { promisify } from "node:util";
import { DDP } from "meteor/ddp";
import { Meteor } from "meteor/meteor";
import { Mongo } from "meteor/mongo";
import { Random } from "meteor/random";
import { assert } from "chai";
import z from "zod";
import type { SubscriberType } from "../../imports/client/subscribers";
import Documents from "../../imports/lib/models/Documents";
import Hunts from "../../imports/lib/models/Hunts";
import MeteorUsers from "../../imports/lib/models/MeteorUsers";
import Puzzles from "../../imports/lib/models/Puzzles";
import mediasoupJoin from "../../imports/lib/publications/mediasoupJoin";
import subscribersFetch from "../../imports/lib/publications/subscribersFetch";
import subscribersInc from "../../imports/lib/publications/subscribersInc";
import insertDocumentImage from "../../imports/methods/insertDocumentImage";
import listDocumentSheets from "../../imports/methods/listDocumentSheets";
import sendChatMessage from "../../imports/methods/sendChatMessage";
import TypedMethod from "../../imports/methods/TypedMethod";
import createUserForTest from "../lib/createUserForTest";
import resetDatabase from "../lib/resetDatabase";

// Test-only setup methods that bypass our normal permission checks.
const createHuntWithDocument = new TypedMethod(
  "test.methods.huntMembershipChecks.createHuntWithDocument",
  z.tuple([z.strictObject({ memberId: z.string() })]),
  z.strictObject({ puzzleId: z.string(), documentId: z.string() }),
);

if (Meteor.isServer) {
  const { anyone }: typeof import("../../imports/server/access") =
    require("../../imports/server/access");
  const defineMethod: typeof import("../../imports/server/methods/defineMethod").default =
    require("../../imports/server/methods/defineMethod").default;

  const assertAppTest = () => {
    if (!Meteor.isAppTest) {
      throw new Meteor.Error(500, "This code must not run in production");
    }
  };

  defineMethod(createHuntWithDocument, {
    access: anyone,
    async run({ memberId }) {
      assertAppTest();
      const huntId = await Hunts.insertAsync({
        name: "Membership check test hunt",
        hasGuessQueue: true,
        createdBy: memberId,
      });
      await MeteorUsers.updateAsync(memberId, { $addToSet: { hunts: huntId } });
      const puzzleId = await Puzzles.insertAsync({
        hunt: huntId,
        title: "Membership check test puzzle",
        answers: [],
        expectedAnswerCount: 1,
        createdBy: memberId,
      });
      const documentId = await Documents.insertAsync({
        hunt: huntId,
        puzzle: puzzleId,
        provider: "google",
        value: { type: "spreadsheet", id: "fake-spreadsheet-id" },
        createdBy: memberId,
      });
      return { puzzleId, documentId };
    },
  });
}

if (Meteor.isClient) {
  const typedSubscribe = require("../../imports/client/typedSubscribe")
    .default as typeof import("../../imports/client/typedSubscribe").default;

  const login = (email: string) =>
    promisify(Meteor.loginWithPassword)(email, "password");

  const chatContent = JSON.stringify({
    type: "message",
    children: [{ text: "hello" }],
  });

  describe("hunt membership checks", function () {
    let puzzleId: string;
    let documentId: string;

    beforeEach(async function () {
      await resetDatabase("hunt membership checks");
      const memberId = await createUserForTest({
        email: "member@example.com",
        password: "password",
      });
      await createUserForTest({
        email: "outsider@example.com",
        password: "password",
      });
      ({ puzzleId, documentId } = await createHuntWithDocument.callPromise({
        memberId,
      }));
    });

    it("only lets hunt members send chat messages", async function () {
      await login("outsider@example.com");
      await assert.isRejected(
        sendChatMessage.callPromise({ puzzleId, content: chatContent }),
        /not a member of hunt/,
      );

      await login("member@example.com");
      await sendChatMessage.callPromise({ puzzleId, content: chatContent });
    });

    it("only tracks and shows viewers who are hunt members", async function () {
      const { Subscribers } =
        require("../../imports/client/subscribers") as typeof import("../../imports/client/subscribers");

      // Stay logged in as both users at once, so that they're viewing the
      // puzzle at the same time.
      const memberConnection = DDP.connect(Meteor.absoluteUrl());
      try {
        const memberSubscribers = new Mongo.Collection<SubscriberType>(
          "subscribers",
          { connection: memberConnection },
        );
        const { id: memberId } = await memberConnection.callAsync<{
          id: string;
        }>("login", {
          user: { email: "member@example.com" },
          password: "password",
        });
        const memberSubscribe = (name: string) =>
          new Promise<void>((resolve, reject) => {
            memberConnection.subscribe(
              name,
              { puzzleId },
              { onReady: resolve, onStop: reject },
            );
          });
        await memberSubscribe(subscribersInc.name);

        await login("outsider@example.com");
        await assert.isRejected(
          typedSubscribe.async(subscribersInc, { puzzleId }),
          /not a member of hunt/,
        );
        await typedSubscribe.async(subscribersFetch, { puzzleId });
        assert.deepEqual(await Subscribers.find().fetchAsync(), []);

        await memberSubscribe(subscribersFetch.name);
        assert.deepEqual(
          await memberSubscribers.find().mapAsync(({ user }) => user),
          [memberId],
        );
      } finally {
        memberConnection.disconnect();
      }
    });

    it("only lets hunt members join calls", async function () {
      const args = { callId: puzzleId, tabId: Random.id() };

      await login("outsider@example.com");
      await assert.isRejected(
        typedSubscribe.async(mediasoupJoin, args),
        /not a member of hunt/,
      );

      await login("member@example.com");
      const handle = await typedSubscribe.async(mediasoupJoin, args);
      handle.stop();
    });

    it("only lets hunt members list document sheets", async function () {
      await login("outsider@example.com");
      await assert.isRejected(
        listDocumentSheets.callPromise({ documentId }),
        /not a member of hunt/,
      );

      // Members get past the membership check to the (unconfigured) script.
      await login("member@example.com");
      await assert.isRejected(
        listDocumentSheets.callPromise({ documentId }),
        /Google Script is not configured/,
      );
    });

    it("only lets hunt members insert document images", async function () {
      const image = {
        source: "link" as const,
        url: "https://example.com/image.png",
      };

      await login("outsider@example.com");
      await assert.isRejected(
        insertDocumentImage.callPromise({ documentId, sheetId: 0, image }),
        /not a member of hunt/,
      );

      await login("member@example.com");
      await assert.isRejected(
        insertDocumentImage.callPromise({ documentId, sheetId: 0, image }),
        /Google Script is not configured/,
      );
    });
  });
}
