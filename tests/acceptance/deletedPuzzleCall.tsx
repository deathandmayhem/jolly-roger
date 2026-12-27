import { promisify } from "node:util";
import { Meteor } from "meteor/meteor";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { assert } from "chai";
import { MemoryRouter } from "react-router";
import sinon from "sinon";
import FixtureHunt from "../../imports/FixtureHunt";
import addHuntUser from "../../imports/methods/addHuntUser";
import createFixtureHunt from "../../imports/methods/createFixtureHunt";
import destroyPuzzle from "../../imports/methods/destroyPuzzle";
import provisionFirstUser from "../../imports/methods/provisionFirstUser";
import resetDatabase from "../lib/resetDatabase";
import { USER_EMAIL, USER_PASSWORD } from "./lib";

if (Meteor.isClient) {
  const Routes: typeof import("../../imports/client/components/Routes").default =
    require("../../imports/client/components/Routes").default;

  const huntId = FixtureHunt._id;
  const puzzleId = FixtureHunt.puzzles[0]!._id;

  describe("deleting a puzzle during its audio call", function () {
    this.timeout(15000);

    let audioContext: AudioContext;

    before(async function () {
      await resetDatabase("deletedPuzzleCall");
      await provisionFirstUser.callPromise({
        email: USER_EMAIL,
        password: USER_PASSWORD,
      });
      await promisify(Meteor.loginWithPassword)(USER_EMAIL, USER_PASSWORD);
      await createFixtureHunt.callPromise();
      await addHuntUser.callPromise({ huntId, email: USER_EMAIL });
    });

    beforeEach(function () {
      audioContext = new AudioContext();
    });

    afterEach(async function () {
      cleanup();
      sinon.restore();
      await audioContext.close();
    });

    it("turns off the microphone", async function () {
      const { stream } = audioContext.createMediaStreamDestination();
      const microphone = stream.getAudioTracks()[0]!;
      sinon.stub(navigator.mediaDevices, "getUserMedia").resolves(stream);

      render(
        <MemoryRouter initialEntries={[`/hunts/${huntId}/puzzles/${puzzleId}`]}>
          <Routes />
        </MemoryRouter>,
      );
      fireEvent.click(
        await screen.findByRole(
          "button",
          { name: "Start audio call" },
          { timeout: 5000 },
        ),
      );
      await screen.findByText("1 caller", undefined, { timeout: 5000 });
      assert.equal(microphone.readyState, "live");

      await destroyPuzzle.callPromise({
        puzzleId,
        copySheetsToReplacement: false,
      });
      await screen.findByText("This Jolly Roger entry has been removed");
      await waitFor(() => assert.equal(microphone.readyState, "ended"));
    });
  });
}
