import { promisify } from "node:util";
import { Meteor } from "meteor/meteor";
import { assert } from "chai";
import Puzzles from "../../imports/lib/models/Puzzles";
import puzzlesForHunt from "../../imports/lib/publications/puzzlesForHunt";
import createFixtureHunt from "../../imports/methods/createFixtureHunt";
import provisionFirstUser from "../../imports/methods/provisionFirstUser";
import updatePuzzle from "../../imports/methods/updatePuzzle";
import resetDatabase from "../lib/resetDatabase";
import { USER_EMAIL, USER_PASSWORD } from "./lib";

if (Meteor.isClient) {
  const typedSubscribe = require("../../imports/client/typedSubscribe")
    .default as typeof import("../../imports/client/typedSubscribe").default;

  describe("updatePuzzle", function () {
    const huntId = "S5BBzdFRnKSDktDwd";
    const puzzleId = "hiMpJHfWjotCGb9NT";

    beforeEach(async function () {
      await resetDatabase("updatePuzzle");
      await provisionFirstUser.callPromise({
        email: USER_EMAIL,
        password: USER_PASSWORD,
      });
      await promisify(Meteor.loginWithPassword)(USER_EMAIL, USER_PASSWORD);
      await createFixtureHunt.callPromise();
      await typedSubscribe.async(puzzlesForHunt, { huntId });
    });

    for (const completedWithNoAnswer of [false, true]) {
      it(`clears the URL when completedWithNoAnswer is ${completedWithNoAnswer}`, async function () {
        const before = await Puzzles.findOneAsync(puzzleId);
        assert.isDefined(before?.url, "Fixture puzzle should start with a URL");

        await updatePuzzle.callPromise({
          puzzleId,
          title: before.title,
          tags: [],
          expectedAnswerCount: 1,
          completedWithNoAnswer,
        });

        const after = await Puzzles.findOneAsync(puzzleId);
        assert.isUndefined(after?.url);
        assert.equal(
          after?.completedWithNoAnswer ?? false,
          completedWithNoAnswer,
        );
      });
    }

    it("updates the fields it is given", async function () {
      const fields = {
        title: "America’s Best Friends",
        url: "https://example.com/puzzle",
        expectedAnswerCount: 2,
        completedWithNoAnswer: true,
      };
      await updatePuzzle.callPromise({ puzzleId, tags: [], ...fields });

      const after = await Puzzles.findOneAsync(puzzleId);
      assert.deepInclude(after, { ...fields, tags: [] });
    });

    it("removes optional fields that are left out", async function () {
      const required = {
        puzzleId,
        title: "America’s Best Friends",
        tags: [],
        expectedAnswerCount: 0,
      };
      await updatePuzzle.callPromise({
        ...required,
        completedWithNoAnswer: true,
      });
      await updatePuzzle.callPromise(required);

      const after = await Puzzles.findOneAsync(puzzleId);
      assert.notProperty(after, "url");
      assert.notProperty(after, "completedWithNoAnswer");
    });
  });
}
