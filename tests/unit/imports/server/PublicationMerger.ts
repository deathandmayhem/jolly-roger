import type { Subscription } from "meteor/meteor";
import { assert } from "chai";
import PublicationMerger from "../../../../imports/server/PublicationMerger";

describe("PublicationMerger", function () {
  // Publications register cleanup as they finish loading, which can be after
  // the client has disconnected. Dropping it leaks an observer.
  describe("runs cleanup registered after stopping", function () {
    const createMerger = () => {
      const stopHooks: (() => void)[] = [];
      const mainSub = {
        onStop: (hook: () => void) => stopHooks.push(hook),
      } as unknown as Subscription;
      return {
        merger: new PublicationMerger(mainSub),
        stopMainSub: () => stopHooks.forEach((hook) => hook()),
      };
    };

    const cleansUp = (sub: Subscription) => {
      let called = false;
      sub.onStop(() => {
        called = true;
      });
      return called;
    };

    it("when the sub was removed", function () {
      const { merger } = createMerger();
      const sub = merger.newSub();
      assert.isFalse(cleansUp(sub));
      merger.removeSub(sub);
      assert.isTrue(cleansUp(sub));
    });

    it("when the main subscription stopped", function () {
      const { merger, stopMainSub } = createMerger();
      const sub = merger.newSub();
      stopMainSub();
      assert.isTrue(cleansUp(sub));
      assert.isTrue(cleansUp(merger.newSub()));
    });
  });
});
