import { cleanup, renderHook } from "@testing-library/react";
import { assert } from "chai";
import { serialize } from "liqe";
import useSearchQuery from "../../../../../imports/client/hooks/useSearchQuery";

describe("useSearchQuery", function () {
  afterEach(function () {
    cleanup();
  });

  const render = (initial: string) =>
    renderHook(({ search }: { search: string }) => useSearchQuery(search), {
      initialProps: { search: initial },
    });

  it("returns no query for blank input", function () {
    const { result } = render("  ");
    assert.isUndefined(result.current.query);
    assert.isUndefined(result.current.error);
  });

  it("parses a valid query", function () {
    const { result } = render("group:foo");
    assert.equal(serialize(result.current.query!), "group:foo");
    assert.isUndefined(result.current.error);
  });

  it("keeps the last good query while the input doesn't parse", function () {
    const { result, rerender } = render("group:foo");
    rerender({ search: 'group:foo title:"bar' });
    assert.equal(serialize(result.current.query!), "group:foo");
    assert.isString(result.current.error);

    rerender({ search: 'group:foo title:"bar"' });
    assert.equal(serialize(result.current.query!), 'group:foo title:"bar"');
    assert.isUndefined(result.current.error);
  });

  it("does not filter when the first input doesn't parse", function () {
    const { result } = render("(foo");
    assert.isUndefined(result.current.query);
    assert.isString(result.current.error);
  });

  it("forgets the last good query once the input is cleared", function () {
    const { result, rerender } = render("group:foo");
    rerender({ search: "" });
    rerender({ search: "(foo" });
    assert.isUndefined(result.current.query);
    assert.isString(result.current.error);
  });
});
