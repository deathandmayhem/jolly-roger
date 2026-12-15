import { cleanup, render, waitFor } from "@testing-library/react";
import { assert } from "chai";
import { MemoryRouter, useLocation } from "react-router";
import useSearchString from "../../../../../imports/client/hooks/useSearchString";

describe("useSearchString", function () {
  // fireEvent wraps events in act(), which would finish the router's
  // transition before the next key
  const typeKey = (input: HTMLInputElement, key: string) => {
    input.setRangeText(key, input.selectionStart!, input.selectionEnd!, "end");
    input.dispatchEvent(new InputEvent("input", { bubbles: true }));
  };

  afterEach(function () {
    cleanup();
  });

  it("keeps keys typed before the URL updates", async function () {
    let search: string | undefined;
    const Page = () => {
      search = useLocation().search;
      const [searchString, setSearchString] = useSearchString();
      return (
        <input
          value={searchString}
          onChange={(e) => setSearchString(e.currentTarget.value)}
        />
      );
    };
    const { container } = render(
      <MemoryRouter initialEntries={["/?q=ad"]}>
        <Page />
      </MemoryRouter>,
    );
    const input = container.querySelector("input")!;

    input.setSelectionRange(1, 1);
    typeKey(input, "b");
    typeKey(input, "c");
    assert.strictEqual(input.value, "abcd");
    assert.strictEqual(input.selectionStart, 3);

    await waitFor(() => assert.strictEqual(search, "?q=abcd"));
    assert.strictEqual(input.value, "abcd");
  });
});
