import { promisify } from "node:util";
import { Meteor } from "meteor/meteor";
import { Tracker } from "meteor/tracker";
import { act, cleanup, render } from "@testing-library/react";
import { assert } from "chai";
import type React from "react";
import type { NavigateFunction } from "react-router";
import {
  MemoryRouter,
  Routes as ReactRouterRoutes,
  Route,
  useNavigate,
} from "react-router";
import sinon from "sinon";
import z from "zod";
import FixtureHunt from "../../imports/FixtureHunt";
import { GLOBAL_SCOPE } from "../../imports/lib/isAdmin";
import { addUserToRole } from "../../imports/lib/permission_stubs";
import addHuntUser from "../../imports/methods/addHuntUser";
import createFixtureHunt from "../../imports/methods/createFixtureHunt";
import createHunt from "../../imports/methods/createHunt";
import provisionFirstUser from "../../imports/methods/provisionFirstUser";
import reportAttention from "../../imports/methods/reportAttention";
import setFeatureFlag from "../../imports/methods/setFeatureFlag";
import TypedMethod from "../../imports/methods/TypedMethod";
import createUserForTest from "../lib/createUserForTest";
import resetDatabase from "../lib/resetDatabase";
import { stabilize, USER_EMAIL, USER_PASSWORD } from "./lib";

// A no-op round trip. On reconnect, Meteor's login resumption blocks other
// methods from running, so waiting for this method to return lets us block
// until the reconnect completes.
const barrier = new TypedMethod(
  "test.methods.attentionReportingBarrier",
  z.tuple([]),
  z.void(),
);

const makeAdmin = new TypedMethod(
  "test.methods.attentionReportingMakeAdmin",
  z.tuple([z.strictObject({ userId: z.string() })]),
  z.void(),
);

if (Meteor.isServer) {
  const { anyone }: typeof import("../../imports/server/access") =
    require("../../imports/server/access");
  const defineMethod: typeof import("../../imports/server/methods/defineMethod").default =
    require("../../imports/server/methods/defineMethod").default;
  defineMethod(barrier, {
    access: anyone,
    async run() {
      // no-op
    },
  });
  defineMethod(makeAdmin, {
    access: anyone,
    async run({ userId }) {
      if (!Meteor.isAppTest) {
        throw new Meteor.Error(500, "This code must not run in production");
      }
      await addUserToRole(userId, GLOBAL_SCOPE, "admin");
    },
  });
}

if (Meteor.isClient) {
  const Routes: typeof import("../../imports/client/components/Routes").default =
    require("../../imports/client/components/Routes").default;
  const {
    default: AttentionReporter,
    useIframeAttention,
  }: typeof import("../../imports/client/components/AttentionReporter") =
    require("../../imports/client/components/AttentionReporter");
  const {
    REPORT_INTERVAL_MS,
  }: typeof import("../../imports/client/hooks/useAttentionReport") =
    require("../../imports/client/hooks/useAttentionReport");

  const navigate: React.RefObject<NavigateFunction | null> = {
    current: null,
  };

  const NavigateCapture = () => {
    navigate.current = useNavigate();
    return null;
  };

  const TestApp = () => {
    return (
      <MemoryRouter>
        <Routes />
        <ReactRouterRoutes>
          <Route path="*" element={<NavigateCapture />} />
        </ReactRouterRoutes>
      </MemoryRouter>
    );
  };

  const afterFlush = () =>
    new Promise<void>((resolve) => {
      Tracker.afterFlush(resolve);
    });

  const visit = async (url: string) => {
    await act(async () => {
      await stabilize();
      await navigate.current!(url);
      await stabilize();
    });
  };

  const settle = () =>
    act(
      () =>
        new Promise((resolve) => {
          setTimeout(resolve, REPORT_INTERVAL_MS + 100);
        }),
    );

  const setReportingDisabled = async (disabled: boolean) => {
    await act(async () => {
      await setFeatureFlag.callPromise({
        name: "disable.attention_reporting",
        type: disabled ? "on" : "off",
      });
      await afterFlush();
    });
  };

  const fixtureHunt = FixtureHunt._id;
  const fixturePuzzle = FixtureHunt.puzzles[0]!._id;
  const puzzleUrl = `/hunts/${fixtureHunt}/puzzles/${fixturePuzzle}`;

  describe("attention reporting", function () {
    this.timeout(10000);

    let callSpy: sinon.SinonSpy;

    const reports = () =>
      callSpy
        .getCalls()
        .filter((call) => call.args[0] === reportAttention.name)
        .map((call) => call.args[1]);

    const lastContext = () => {
      const { huntId, puzzleId } = reports().at(-1).context;
      return { huntId, puzzleId };
    };

    before(async function () {
      await resetDatabase("attention reporting");
      await provisionFirstUser.callPromise({
        email: USER_EMAIL,
        password: USER_PASSWORD,
      });
      await promisify(Meteor.loginWithPassword)(USER_EMAIL, USER_PASSWORD);
      await createFixtureHunt.callPromise();
      await addHuntUser.callPromise({ huntId: fixtureHunt, email: USER_EMAIL });
    });

    after(async function () {
      await promisify(Meteor.logout)();
    });

    beforeEach(function () {
      callSpy = sinon.spy(Meteor, "call");
    });

    afterEach(function () {
      cleanup();
      sinon.restore();
      navigate.current = null;
    });

    it("reports the current page's hunt and puzzle", async function () {
      render(<TestApp />);

      await visit(puzzleUrl);
      await settle();
      assert.deepEqual(lastContext(), {
        huntId: fixtureHunt,
        puzzleId: fixturePuzzle,
      });

      await visit(`/hunts/${fixtureHunt}/puzzles`);
      await settle();
      assert.deepEqual(lastContext(), {
        huntId: fixtureHunt,
        puzzleId: undefined,
      });

      await visit("/users");
      await settle();
      assert.deepEqual(lastContext(), {
        huntId: undefined,
        puzzleId: undefined,
      });
    });

    it("reports a hunt once the user joins it", async function () {
      const otherAdminEmail = "other-admin@example.com";
      const otherAdminId = await createUserForTest({
        email: otherAdminEmail,
        password: "password",
      });
      await makeAdmin.callPromise({ userId: otherAdminId });
      await promisify(Meteor.loginWithPassword)(otherAdminEmail, "password");
      const huntId = await createHunt.callPromise({
        name: "Other Admin's Hunt",
        mailingLists: [],
        hasGuessQueue: true,
      });
      await promisify(Meteor.loginWithPassword)(USER_EMAIL, USER_PASSWORD);
      render(<TestApp />);

      await visit(`/hunts/${huntId}/puzzles`);
      await settle();
      assert.deepEqual(lastContext(), {
        huntId: undefined,
        puzzleId: undefined,
      });

      await act(async () => {
        await addHuntUser.callPromise({ huntId, email: USER_EMAIL });
        await afterFlush();
      });
      await settle();
      assert.deepEqual(lastContext(), { huntId, puzzleId: undefined });
    });

    it("clears a descendant's iframe focus when it unmounts", async function () {
      const IframeProbe = () => {
        useIframeAttention(true);
        return null;
      };
      const ProbeApp = ({ probe }: { probe: boolean }) => (
        <MemoryRouter>
          <AttentionReporter>{probe && <IframeProbe />}</AttentionReporter>
        </MemoryRouter>
      );

      const { rerender } = render(<ProbeApp probe />);
      await settle();
      assert.isTrue(reports().at(-1).signals.iframeFocused.value);

      rerender(<ProbeApp probe={false} />);
      await settle();
      assert.isFalse(reports().at(-1).signals.iframeFocused.value);
    });

    it("reports again after a reconnect", async function () {
      render(<TestApp />);
      await visit(puzzleUrl);
      await settle();
      const reportsBefore = reports().length;

      // Separate acts, so React renders the disconnected state before the
      // reconnect
      await act(async () => {
        Meteor.disconnect();
        await afterFlush();
      });
      await act(async () => {
        Meteor.reconnect();
        await barrier.callPromise();
        await afterFlush();
      });
      await settle();

      assert.lengthOf(reports(), reportsBefore + 1);
      assert.deepEqual(lastContext(), {
        huntId: fixtureHunt,
        puzzleId: fixturePuzzle,
      });
    });

    it("pauses reporting while the circuit breaker is on", async function () {
      render(<TestApp />);
      await visit(puzzleUrl);
      await settle();

      await setReportingDisabled(true);
      const reportsBefore = reports().length;
      await visit(`/hunts/${fixtureHunt}/puzzles`);
      await settle();
      assert.lengthOf(reports(), reportsBefore);

      await setReportingDisabled(false);
      await settle();
      assert.lengthOf(reports(), reportsBefore + 1);
      assert.deepEqual(lastContext(), {
        huntId: fixtureHunt,
        puzzleId: undefined,
      });
    });
  });
}
