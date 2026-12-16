import { act, cleanup, renderHook } from "@testing-library/react";
import { assert } from "chai";
import { createElement, type ReactNode } from "react";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import useSearchParamState from "../../../../../imports/client/hooks/useSearchParamState";

describe("useSearchParamState", function () {
  afterEach(function () {
    cleanup();
  });

  const render = (initialUrl: string) =>
    renderHook(
      () => {
        const [value, setValue] = useSearchParamState("q");
        return {
          value,
          setValue,
          location: useLocation(),
          navigate: useNavigate(),
        };
      },
      {
        wrapper: ({ children }: { children: ReactNode }) =>
          createElement(
            MemoryRouter,
            { initialEntries: [initialUrl] },
            children,
          ),
      },
    );

  it("starts from the URL", function () {
    const { result } = render("/list?q=group%3Afoo");
    assert.equal(result.current.value, "group:foo");
  });

  it("updates the value and the URL, keeping other parameters", function () {
    const { result } = render("/list?mode=x");
    act(() => {
      result.current.setValue("a");
    });
    act(() => {
      result.current.setValue("ab");
    });
    assert.equal(result.current.value, "ab");
    const params = new URLSearchParams(result.current.location.search);
    assert.equal(params.get("q"), "ab");
    assert.equal(params.get("mode"), "x");
  });

  it("removes the parameter when cleared", function () {
    const { result } = render("/list?q=foo");
    act(() => {
      result.current.setValue("");
    });
    assert.equal(result.current.value, "");
    assert.equal(result.current.location.search, "");
  });

  it("adopts URL changes made elsewhere", function () {
    const { result } = render("/list?q=foo");
    act(() => {
      result.current.navigate("/list?q=bar");
    });
    assert.equal(result.current.value, "bar");
  });

  it("adopts a URL change after edits that ended where they started", function () {
    const { result } = render("/list");
    act(() => {
      result.current.setValue("a");
      result.current.setValue("");
    });
    act(() => {
      result.current.navigate("/list?q=a");
    });
    assert.equal(result.current.value, "a");
  });

  it("replaces the history entry instead of pushing", function () {
    const { result } = render("/list");
    act(() => {
      result.current.setValue("a");
    });
    // With a replace there's still only one history entry, so going back stays
    // put; a push would have returned to the bare /list.
    act(() => {
      result.current.navigate(-1);
    });
    assert.equal(result.current.location.search, "?q=a");
  });
});
