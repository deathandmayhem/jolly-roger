import { promisify } from "node:util";
import { DDP } from "meteor/ddp";
import { Meteor } from "meteor/meteor";
import { render, waitFor } from "@testing-library/react";
import { assert } from "chai";
import type { RouteObject } from "react-router";
import { MemoryRouter } from "react-router";
import FixtureHunt from "../../imports/FixtureHunt";
import Logger from "../../imports/Logger";
import addHuntUser from "../../imports/methods/addHuntUser";
import createFixtureHunt from "../../imports/methods/createFixtureHunt";
import generateHuntInvitationCode from "../../imports/methods/generateHuntInvitationCode";
import provisionFirstUser from "../../imports/methods/provisionFirstUser";
import updateHunt from "../../imports/methods/updateHunt";
import createUserForTest from "../lib/createUserForTest";
import resetDatabase from "../lib/resetDatabase";
import { USER_EMAIL, USER_PASSWORD } from "./lib";

const MEMBER_EMAIL = "member@example.com";

function enumeratePaths(
  routes: RouteObject[],
  prefix = "",
  acc: string[] = [],
): string[] {
  routes.forEach((route) => {
    if (route.children) {
      enumeratePaths(route.children, `${prefix}${route.path}/`, acc);
    }
    acc.push(`${prefix}${route.path}`);
  });
  return acc;
}

if (Meteor.isClient) {
  const Routes: typeof import("../../imports/client/components/Routes").default =
    require("../../imports/client/components/Routes").default;
  const {
    AuthenticatedRouteList,
  }: typeof import("../../imports/client/components/AuthenticatedRoutes") = require("../../imports/client/components/AuthenticatedRoutes");
  const {
    RouteList,
    UnauthenticatedRouteList,
  }: typeof import("../../imports/client/components/Routes") = require("../../imports/client/components/Routes");

  // routes that work whether or not you're logged in
  const sharedRoutes = RouteList.filter(
    (r) =>
      !AuthenticatedRouteList.includes(r) &&
      !UnauthenticatedRouteList.includes(r),
  );
  const authenticatedPaths = enumeratePaths([
    ...AuthenticatedRouteList,
    ...sharedRoutes,
  ]);
  const unauthenticatedPaths = enumeratePaths([
    ...UnauthenticatedRouteList,
    ...sharedRoutes,
  ]);

  const assertRenders = async (url: string) => {
    const errors: unknown[] = [];
    const { container } = render(
      <MemoryRouter initialEntries={[url]}>
        <Routes />
      </MemoryRouter>,
      {
        onCaughtError: (error) => errors.push(error),
        onRecoverableError: (error) =>
          errors.push((error as Error).cause ?? error),
      },
    );
    await waitFor(
      () => {
        // waitFor retries when we throw, so stop waiting and report these below
        if (errors.length > 0) return;
        assert.isTrue(DDP._allSubscriptionsReady(), "subscriptions are ready");
        assert.isNotEmpty(container.textContent);
        assert.notMatch(container.textContent, /\bloading\b/i);
        assert.isNull(container.querySelector(".fa-spinner"));
      },
      { timeout: 4000 },
    );
    if (errors.length > 0) {
      throw errors[0];
    }
  };

  const fixtureHunt = FixtureHunt._id;
  const fixturePuzzle = FixtureHunt.puzzles[0]!._id;
  let invitationCode: string;

  describe("routes", function () {
    // Bump the timeout to 5 seconds.  It probably shouldn't take this long,
    // but we've seen flakes in CI when setup or routes (especially
    // `/hunts/:huntId/puzzles`) take over 2000 ms (the default timeout).
    this.timeout(5000);

    before(async function () {
      await resetDatabase("route");
      await provisionFirstUser.callPromise({
        email: USER_EMAIL,
        password: USER_PASSWORD,
      });
      await promisify(Meteor.loginWithPassword)(USER_EMAIL, USER_PASSWORD);
      await createFixtureHunt.callPromise();
      await addHuntUser.callPromise({ huntId: fixtureHunt, email: USER_EMAIL });
      await createUserForTest({
        email: MEMBER_EMAIL,
        password: USER_PASSWORD,
        hunts: [fixtureHunt],
      });
      // go back to the default permissions, since the fixture hunt lets every
      // member send invitations
      await updateHunt.callPromise({
        huntId: fixtureHunt,
        value: {
          name: FixtureHunt.name,
          mailingLists: [],
          hasGuessQueue: true,
        },
      });
      invitationCode = await generateHuntInvitationCode.callPromise({
        huntId: fixtureHunt,
      });
    });

    const substituteUrl = (path: string) => {
      const substitutions = {
        huntId: fixtureHunt,
        puzzleId: fixturePuzzle,
        userId: Meteor.userId()!,
        sourceUserId: Meteor.userId()!,
        invitationCode,
      };

      const url = Object.entries(substitutions).reduce(
        (acc, [k, v]) => acc.replace(`:${k}`, v),
        path,
      );
      const unreplaced = new Set([...url.matchAll(/:(\w+)/g)].map((m) => m[1]));
      if (unreplaced.size > 0) {
        if (unreplaced.has("token")) {
          Logger.info("Ignoring route with :token parameter");
          unreplaced.delete("token");
        }
        if (unreplaced.size === 0) {
          Logger.info("Skipping route", { path });
          return undefined;
        }
        throw new Error(`Unknown parameters: ${[...unreplaced].join(", ")}`);
      }

      return url;
    };

    for (const [role, email] of [
      ["an admin", USER_EMAIL],
      ["an ordinary hunt member", MEMBER_EMAIL],
    ] as const) {
      describe(`which are authenticated, as ${role}`, function () {
        before(async function () {
          await promisify(Meteor.loginWithPassword)(email, USER_PASSWORD);
        });

        authenticatedPaths.forEach((p) => {
          it(`works for path ${p}`, async function () {
            const url = substituteUrl(p);
            if (!url) {
              this.skip();
            }

            await assertRenders(url);
          });
        });

        it("works for a puzzle that doesn't exist", async function () {
          await assertRenders(`/hunts/${fixtureHunt}/puzzles/nonexistent`);
        });
      });
    }

    describe("which are unauthenticated", function () {
      before(async function () {
        await promisify(Meteor.logout)();
      });

      unauthenticatedPaths.forEach((p) => {
        it(`works for path ${p}`, async function () {
          const url = substituteUrl(p);
          if (!url) {
            this.skip();
          }

          await assertRenders(url);
        });
      });
    });
  });
}
