import { promisify } from "node:util";
import { Meteor } from "meteor/meteor";
import { Random } from "meteor/random";
import { Tracker } from "meteor/tracker";
import { assert } from "chai";
import { MemoryRouter, Route, Routes } from "react-router";
import sinon from "sinon";
import z from "zod";
import FixtureHunt from "../../imports/FixtureHunt";
import {
  FIREHOSE_PAGE_SIZE,
  FIREHOSE_WINDOW,
} from "../../imports/lib/config/firehose";
import type { ChatMessageType } from "../../imports/lib/models/ChatMessages";
import ChatMessages, {
  contentFromMessage,
} from "../../imports/lib/models/ChatMessages";
import firehosePageStart from "../../imports/lib/publications/firehosePageStart";
import createFixtureHunt from "../../imports/methods/createFixtureHunt";
import provisionFirstUser from "../../imports/methods/provisionFirstUser";
import TypedMethod from "../../imports/methods/TypedMethod";
import resetDatabase from "../lib/resetDatabase";
import { USER_EMAIL, USER_PASSWORD } from "./lib";

const insertMessages = new TypedMethod(
  "test.methods.firehose.insertMessages",
  z.tuple([
    z.strictObject({
      timestamps: z.date().array(),
      text: z.string().default("test message"),
    }),
  ]),
  z.void(),
);

if (Meteor.isServer) {
  const { anyone }: typeof import("../../imports/server/access") =
    require("../../imports/server/access");
  const defineMethod: typeof import("../../imports/server/methods/defineMethod").default =
    require("../../imports/server/methods/defineMethod").default;

  defineMethod(insertMessages, {
    access: anyone,
    async run({ timestamps, text }) {
      if (!Meteor.isAppTest) {
        throw new Meteor.Error(500, "This code must not run in production");
      }
      for (const timestamp of timestamps) {
        await ChatMessages.insertAsync({
          hunt: FixtureHunt._id,
          puzzle: Random.id(),
          content: contentFromMessage(text),
          timestamp,
        });
      }
    },
  });
}

if (Meteor.isClient) {
  const { act, cleanup, fireEvent, render, renderHook, waitFor } =
    require("@testing-library/react") as typeof import("@testing-library/react");
  const useFirehoseMessages =
    require("../../imports/client/hooks/useFirehoseMessages")
      .default as typeof import("../../imports/client/hooks/useFirehoseMessages").default;

  const FirehosePage = require("../../imports/client/components/FirehosePage")
    .default as typeof import("../../imports/client/components/FirehosePage").default;
  const { BreadcrumbsProvider } =
    require("../../imports/client/hooks/breadcrumb") as typeof import("../../imports/client/hooks/breadcrumb");

  describe("useFirehoseMessages", function () {
    // Tests refer to messages by when they were sent, in seconds after `start`
    const start = Date.UTC(2026, 0, 16);
    const at = (second: number) => new Date(start + second * 1000);
    const secondOf = (m: ChatMessageType) =>
      (m.timestamp.getTime() - start) / 1000;
    const range = (from: number, to: number) =>
      Array.from({ length: to - from }, (_, i) => from + i);
    const insert = (seconds: number[], text?: string) =>
      insertMessages.callPromise({ timestamps: seconds.map(at), text });
    // The server handles messages from each client in order, so by the time
    // this returns, any subscription changes have gone through too.
    const roundTrip = () =>
      act(async () => {
        Tracker.flush();
        await insert([]);
        Tracker.flush();
      });
    // The hook finds out where a page starts before subscribing to it
    const sync = async () => {
      await roundTrip();
      await roundTrip();
    };

    beforeEach(async function () {
      await resetDatabase("useFirehoseMessages");
      await provisionFirstUser.callPromise({
        email: USER_EMAIL,
        password: USER_PASSWORD,
      });
      await promisify(Meteor.loginWithPassword)(USER_EMAIL, USER_PASSWORD);
      await createFixtureHunt.callPromise();
    });

    afterEach(function () {
      cleanup();
      sinon.restore();
    });

    it("drops older pages every so often, unless you're scrolled up", async function () {
      const clock = sinon.useFakeTimers({
        now: start,
        toFake: ["Date", "setInterval", "clearInterval"],
      });
      const all = range(-(FIREHOSE_PAGE_SIZE + 50), 0);
      const newest = all.slice(-FIREHOSE_PAGE_SIZE);
      await insert(all);

      let pinned = false;
      const isPinned = () => pinned;
      const renders: number[][] = [];
      const { result } = renderHook(() => {
        const firehose = useFirehoseMessages(
          FixtureHunt._id,
          "",
          new Map(),
          new Map(),
          false,
          isPinned,
        );
        renders.push(firehose.messages.map(secondOf));
        return firehose;
      });
      await sync();
      assert.deepEqual(renders.at(-1), newest);

      // It looks up where the next page starts ahead of time, so loading it only
      // takes one round trip
      await roundTrip();
      act(() => result.current.loadOlder!());
      await roundTrip();
      assert.deepEqual(renders.at(-1), all);

      act(() => void clock.tick(FIREHOSE_WINDOW));
      await sync();
      assert.deepEqual(renders.at(-1), all);

      pinned = true;
      renders.length = 0;
      act(() => void clock.tick(FIREHOSE_WINDOW));
      await sync();
      assert.deepEqual(renders.at(-1), newest);
      // The newest messages should never have gone away, even briefly
      renders.forEach((messages) => {
        assert.includeMembers(messages, newest);
      });
    });

    it("never shows a mix of two searches' results", async function () {
      sinon.useFakeTimers({ now: start, toFake: ["Date"] });
      const recent = [...range(-FIREHOSE_PAGE_SIZE, 0), 1];
      const oldMatches = range(-1000, -990);
      await insert(oldMatches, "needle");
      await insert(recent);

      const renders: number[][] = [];
      const { result, rerender } = renderHook(
        ({ search }) => {
          const firehose = useFirehoseMessages(
            FixtureHunt._id,
            search,
            new Map(),
            new Map(),
            false,
            () => true,
          );
          renders.push(firehose.messages.map(secondOf));
          return firehose;
        },
        { initialProps: { search: "needle" } },
      );
      await sync();
      assert.deepEqual(renders.at(-1), oldMatches);

      for (const [search, before, after] of [
        ["", oldMatches, recent],
        ["needle", recent, oldMatches],
      ] as const) {
        renders.length = 0;
        rerender({ search });
        assert.isTrue(result.current.searching);
        await sync();
        assert.isFalse(result.current.searching);
        assert.deepEqual(renders.at(-1), after);
        const switched = renders.findIndex((r) => r[0] === after[0]);
        renders.forEach((messages, i) => {
          assert.deepEqual(messages, i < switched ? before : after);
        });
      }
    });

    it("counts every message in the hunt, even ones it hasn't loaded", async function () {
      const clock = sinon.useFakeTimers({
        now: start,
        toFake: ["Date", "setInterval", "clearInterval"],
      });
      const older = FIREHOSE_PAGE_SIZE + 50;
      await insert(range(-older, 0));
      const totals: (number | undefined)[] = [];
      const { result, rerender } = renderHook(
        ({ search }) => {
          const firehose = useFirehoseMessages(
            FixtureHunt._id,
            search,
            new Map(),
            new Map(),
            false,
            () => true,
          );
          if (!firehose.loading) {
            totals.push(firehose.totalCount);
          }
          return firehose;
        },
        { initialProps: { search: "" } },
      );
      await sync();
      assert.equal(result.current.totalCount, older);

      await act(() => insert([1, 2]));
      await sync();
      assert.equal(result.current.totalCount, older + 2);

      // Neither searching nor starting over from a newer time changes the total
      totals.length = 0;
      rerender({ search: "no matches" });
      await sync();
      assert.isEmpty(result.current.messages);
      act(() => void clock.tick(FIREHOSE_WINDOW));
      await sync();
      assert.deepEqual([...new Set(totals)], [older + 2]);
    });

    it("waits for names to load before searching", async function () {
      const subscribe = sinon.spy(Meteor, "subscribe");
      const lookups = () => subscribe.withArgs(firehosePageStart.name);
      const { rerender } = renderHook(
        ({ namesLoading }) =>
          useFirehoseMessages(
            FixtureHunt._id,
            "needle",
            new Map(namesLoading ? [] : [["user", "Needle"]]),
            new Map(),
            namesLoading,
            () => true,
          ),
        { initialProps: { namesLoading: true } },
      );
      await sync();
      assert.isFalse(lookups().called);

      rerender({ namesLoading: false });
      await sync();
      assert.isTrue(lookups().called);
      lookups()
        .getCalls()
        .forEach((call) => {
          assert.deepEqual((call.args[1] as any).search[0].senders, ["user"]);
        });
    });
  });

  describe("FirehosePage", function () {
    let clock: sinon.SinonFakeTimers;

    beforeEach(async function () {
      await resetDatabase("FirehosePage");
      await provisionFirstUser.callPromise({
        email: USER_EMAIL,
        password: USER_PASSWORD,
      });
      await promisify(Meteor.loginWithPassword)(USER_EMAIL, USER_PASSWORD);
      await createFixtureHunt.callPromise();
      clock = sinon.useFakeTimers({
        now: Date.UTC(2026, 0, 16),
        toFake: ["Date", "setInterval", "clearInterval"],
      });
      await insertMessages.callPromise({
        timestamps: Array.from(
          { length: 2 * FIREHOSE_PAGE_SIZE + 50 },
          (_, i) => new Date(Date.now() - (i + 1) * 1000),
        ),
      });
    });

    afterEach(function () {
      cleanup();
      sinon.restore();
    });

    const scroller = () =>
      [...document.querySelectorAll<HTMLElement>("div")].find(
        (el) => getComputedStyle(el).overflowY === "scroll",
      )!;
    const rowCount = () => scroller().lastElementChild!.childElementCount;
    const renderPage = async () => {
      const result = render(
        <MemoryRouter initialEntries={[`/hunts/${FixtureHunt._id}/firehose`]}>
          <BreadcrumbsProvider>
            <Routes>
              <Route
                path="/hunts/:huntId/firehose"
                element={<FirehosePage />}
              />
            </Routes>
          </BreadcrumbsProvider>
        </MemoryRouter>,
      );
      await waitFor(() => assert.equal(rowCount(), FIREHOSE_PAGE_SIZE));
      return result;
    };

    it("keeps loading if you reach the top before it's ready to", async function () {
      await renderPage();
      // Start over from a newer time, and scroll up before that finishes
      act(() => void clock.tick(FIREHOSE_WINDOW));
      scroller().scrollTop = 0;
      await waitFor(() => assert.isAbove(rowCount(), FIREHOSE_PAGE_SIZE));
    });

    it("says how much it has loaded", async function () {
      const total = 2 * FIREHOSE_PAGE_SIZE + 50;
      const status = () => scroller().previousElementSibling!;
      const { container } = await renderPage();
      const showing = (count: number) =>
        waitFor(() =>
          assert.equal(
            status().textContent,
            `Showing ${count} of ${total} messages`,
          ),
        );
      await showing(FIREHOSE_PAGE_SIZE);
      const { height } = status().getBoundingClientRect();
      assert.isAbove(height, 0);

      while (rowCount() < total) {
        const before = rowCount();
        scroller().scrollTop = 0;
        await waitFor(() => assert.isAbove(rowCount(), before));
      }
      await showing(total);

      fireEvent.change(container.querySelector("input")!, {
        target: { value: "nothing matches this" },
      });
      await waitFor(() => assert.equal(status().textContent, "Searching..."));
      assert.equal(status().getBoundingClientRect().height, height);
      // The debounce checks the (fake) time
      act(() => void clock.tick(1000));
      await waitFor(() =>
        assert.equal(status().textContent, `No matches in ${total} messages`),
      );
    });

    it("keeps older pages if the search only changes in case or whitespace", async function () {
      const { container } = await renderPage();
      const type = async (value: string) => {
        fireEvent.change(container.querySelector("input")!, {
          target: { value },
        });
        // The debounce checks the (fake) time, but waits in real time
        await act(async () => {
          clock.tick(1000);
          await new Promise((resolve) => {
            setTimeout(resolve, 500);
          });
        });
        // Any subscription changes start after that, and take a few round trips
        for (let i = 0; i < 3; i++) {
          await act(async () => {
            Tracker.flush();
            await insertMessages.callPromise({ timestamps: [] });
            Tracker.flush();
          });
        }
      };
      const status = () => scroller().previousElementSibling!.textContent;

      await type("test message");
      await waitFor(() => assert.match(status(), /^200\+ matches/));
      scroller().scrollTop = 0;
      await waitFor(() => assert.match(status(), /^400\+ matches/));

      const oldestRow = scroller().lastElementChild!.firstElementChild!;
      await type(" Test  message ");
      assert.match(status(), /^400\+ matches/);
      // If the page had been dropped, it could have loaded again by now, but with
      // new elements
      assert.isTrue(oldestRow.isConnected);
    });
  });
}
