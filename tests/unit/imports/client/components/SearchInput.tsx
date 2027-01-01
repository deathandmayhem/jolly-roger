import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { assert } from "chai";
import { useState } from "react";
import SearchInput from "../../../../../imports/client/components/SearchInput";

const TestSearch = () => {
  const [value, setValue] = useState("");
  return (
    <SearchInput
      aria-label="Search"
      placeholder="Filter"
      value={value}
      onChange={setValue}
    />
  );
};

describe("SearchInput", function () {
  afterEach(cleanup);

  it("can be cleared once there's something in it", function () {
    render(<TestSearch />);
    const input = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Search",
    });
    assert.isNull(screen.queryByRole("button"));

    fireEvent.change(input, { target: { value: "treasure" } });
    assert.equal(input.value, "treasure");

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    assert.equal(input.value, "");
    assert.equal(document.activeElement, input);
    assert.isNull(screen.queryByRole("button"));
  });
});
