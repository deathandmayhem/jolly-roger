import type { Mongo } from "meteor/mongo";
import { Random } from "meteor/random";
import type { DocumentType } from "../../../../imports/lib/models/Documents";
import Documents from "../../../../imports/lib/models/Documents";
import type { PeerType } from "../../../../imports/lib/models/mediasoup/Peers";
import Peers from "../../../../imports/lib/models/mediasoup/Peers";
import Settings from "../../../../imports/lib/models/Settings";
import type { User } from "../../../../imports/lib/models/User";
import type Model from "../../../../imports/lib/typedModel/Model";
import type { StrictSelector } from "../../../../imports/lib/typedModel/ValidateSelector";
import typecheckOnly from "../../../lib/typecheckOnly";

// MeteorUsers isn't a Model, but its schema has a good variety of fields
declare const users: Model<typeof User>;

// The arrows below are never invoked: we only need the compiler to check them
describe("ValidateSelector", function () {
  it("rejects fields that aren't in the schema", function () {
    typecheckOnly(() => {
      // @ts-expect-error unknown field
      void Peers.find({ hunt: "hunt", puzzle: "puzzle" });
      // @ts-expect-error unknown field
      void Peers.findOneAsync({ puzzle: "puzzle" });
      // @ts-expect-error unknown field
      void Peers.findAllowingDeleted({ puzzle: "puzzle" });
      // @ts-expect-error unknown field
      void Peers.updateAsync({ puzzle: "puzzle" }, { $set: { muted: true } });
      // @ts-expect-error unknown field
      void Peers.removeAsync({ puzzle: "puzzle" });
      // @ts-expect-error unknown field
      void Peers.destroyAsync({ puzzle: "puzzle" });

      const selector = { hunt: "hunt", puzzle: "puzzle" };
      // @ts-expect-error unknown field in a selector from a variable
      void Peers.find(selector);

      // @ts-expect-error unknown field inside a logical operator
      void Peers.find({ $or: [{ call: "call" }, { puzzle: "puzzle" }] });
      void Peers.find({
        // @ts-expect-error unknown field inside nested logical operators
        $and: [{ $nor: [{ puzzle: "puzzle" }] }],
      });
    });
  });

  it("rejects dotted paths that aren't in the schema", function () {
    typecheckOnly(() => {
      // @ts-expect-error unknown field
      void Documents.find({ "vlaue.id": "id" });
      // @ts-expect-error unknown subfield
      void Documents.find({ "value.idd": "id" });
      // @ts-expect-error unknown subfield of a union
      void Settings.find({ "value.nope": "id" });
      // @ts-expect-error unknown subfield of an array element
      void users.find({ "emails.addres": "user@example.com" });
      // @ts-expect-error unknown subfield of an array element, by index
      void users.find({ "emails.0.addres": "user@example.com" });
      // @ts-expect-error subfield of a string
      void Peers.find({ "call.id": "id" });
    });
  });

  it("rejects values of the wrong type", function () {
    typecheckOnly(() => {
      // @ts-expect-error wrong type
      void Peers.find({ hunt: 1 });
      // @ts-expect-error wrong type at a dotted path
      void Documents.find({ "value.id": 1 });
      // @ts-expect-error wrong type in an operator at a dotted path
      void Documents.find({ "value.id": { $in: [1] } });
      // @ts-expect-error wrong type inside an array element
      void users.find({ "emails.verified": "yes" });
    });
  });

  it("accepts valid selectors", function () {
    typecheckOnly(() => {
      void Peers.find();
      void Peers.find("id");
      void Peers.find({});
      void Peers.find({ hunt: "hunt", call: { $in: ["call"] } });
      void Peers.find({ $or: [{ call: "call" }, { muted: { $ne: true } }] });

      void Documents.find({ "value.id": "id" });
      void Documents.find({ "value.id": { $in: ["id"] } });
      // Only some variants of a setting have these
      void Settings.find({ "value.guild.id": "id" });
      void Settings.find({ "value.id": { $exists: true } });

      void users.find({ hunts: "hunt" });
      void users.find({ "emails.address": "user@example.com" });
      void users.find({ "emails.0.address": "user@example.com" });
      void users.find({ "roles.hunt": "operator" });
      // We don't have a schema for services
      void users.find({ "services.discord.id": "id" });

      const huntId = Random.id();
      void users.find({ [`roles.${huntId}`]: "operator" });
    });
  });

  it("doesn't check selectors with an explicit type", function () {
    typecheckOnly(() => {
      const selector: Mongo.Selector<PeerType> = { puzzle: "puzzle" };
      void Peers.find(selector);
    });
  });

  it("can check a selector with a declared type", function () {
    typecheckOnly(() => {
      const valid: StrictSelector<DocumentType> = {
        hunt: "hunt",
        "value.id": { $in: ["id"] },
        $or: [{ provider: "google" }, { "value.type": "document" }],
      };
      void Documents.find(valid);
      void Documents.find({ ...valid, puzzle: "puzzle" });
      // @ts-expect-error unknown field alongside a valid selector
      void Documents.find({ ...valid, call: "call" });

      // @ts-expect-error unknown subfield
      const badPath: StrictSelector<DocumentType> = { "value.idd": "id" };
      typecheckOnly(badPath);
      const badOperand: StrictSelector<DocumentType> = {
        // @ts-expect-error unknown field inside a logical operator
        $or: [{ call: "call" }],
      };
      typecheckOnly(badOperand);
      // @ts-expect-error wrong type at a dotted path
      const wrongType: StrictSelector<DocumentType> = { "value.id": 1 };
      typecheckOnly(wrongType);
    });
  });
});
