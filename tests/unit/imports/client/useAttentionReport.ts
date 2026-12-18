import { cleanup, renderHook } from "@testing-library/react";
import { assert } from "chai";
import sinon from "sinon";
import type { AttentionClientState } from "../../../../imports/client/hooks/useAttentionReport";
import useAttentionReport, {
  REPORT_INTERVAL_MS,
} from "../../../../imports/client/hooks/useAttentionReport";
import reportAttention from "../../../../imports/methods/reportAttention";

type Props = AttentionClientState & { ready: boolean };

describe("useAttentionReport", function () {
  let clock: sinon.SinonFakeTimers;
  let reportStub: sinon.SinonStub;

  const props: Props = {
    user: "user",
    hunt: "h",
    puzzle: "p",
    tabVisible: true,
    windowFocused: true,
    iframeFocused: false,
    ready: true,
  };

  const renderReport = (initialProps: Props) =>
    renderHook(
      ({ ready, ...state }: Props) => useAttentionReport(state, ready),
      { initialProps },
    );

  const reports = () => reportStub.getCalls().map((call) => call.args[0]);

  beforeEach(function () {
    clock = sinon.useFakeTimers({
      toFake: [
        "setTimeout",
        "clearTimeout",
        "setInterval",
        "Date",
        "performance",
      ],
    });
    reportStub = sinon.stub(reportAttention, "call");
  });

  afterEach(function () {
    cleanup();
    sinon.restore();
  });

  it("measures each value's age from when it changed", function () {
    const { rerender } = renderReport(props);
    clock.tick(500);
    rerender({ ...props, windowFocused: false });
    clock.tick(5000);
    const { signals } = reports()[1];
    assert.equal(signals.windowFocused.age, 500);
    assert.equal(signals.tabVisible.age, 1000);
  });

  it("reports a change right away after a quiet interval", function () {
    const { rerender } = renderReport(props);
    clock.tick(5000);
    rerender({ ...props, puzzle: "p2" });
    clock.tick(0);
    assert.equal(reports().at(-1).context.puzzleId, "p2");
  });

  it("reports a user switching tabs faster than the report interval", function () {
    let current = props;
    const sentAt: number[] = [];
    const visibleWhenSent: boolean[] = [];
    reportStub.callsFake(() => {
      sentAt.push(Date.now());
      visibleWhenSent.push(current.tabVisible);
    });
    const { rerender } = renderReport(current);
    setInterval(() => {
      current = { ...current, tabVisible: !current.tabVisible };
      rerender(current);
    }, 700);
    clock.tick(7000);

    const visibleSent = reports().map(
      ({ signals }) => signals.tabVisible.value,
    );
    assert.deepEqual(visibleSent, visibleWhenSent);
    assert.includeMembers(visibleSent, [true, false]);
    const gaps = sentAt.slice(1).map((at, i) => at - sentAt[i]!);
    assert.isAtLeast(Math.min(...gaps), REPORT_INTERVAL_MS);
    assert.isBelow(Math.max(...gaps), 2 * REPORT_INTERVAL_MS);
  });

  it("never reports a negative age", function () {
    clock.setSystemTime(10000);
    renderReport(props);
    clock.setSystemTime(4000);
    clock.tick(1000);
    assert.equal(reports()[0].signals.windowFocused.age, 0);
  });
});
