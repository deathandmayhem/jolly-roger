import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { assert } from "chai";
import Dropdown from "../../../../../imports/client/rigging/Dropdown";
import DropdownItem from "../../../../../imports/client/rigging/DropdownItem";
import DropdownMenu from "../../../../../imports/client/rigging/DropdownMenu";
import DropdownToggle from "../../../../../imports/client/rigging/DropdownToggle";

describe("Dropdown", function () {
  afterEach(cleanup);

  let chosen: string[];
  let toggle: HTMLElement;
  beforeEach(function () {
    chosen = [];
    render(
      <Dropdown>
        <DropdownToggle>Heading</DropdownToggle>
        <DropdownMenu>
          <DropdownItem onClick={() => chosen.push("port")}>Port</DropdownItem>
          <DropdownItem active onClick={() => chosen.push("starboard")}>
            Starboard
          </DropdownItem>
        </DropdownMenu>
      </Dropdown>,
    );
    toggle = screen.getByRole("button", { name: "Heading" });
  });

  it("closes after choosing an item", function () {
    assert.isNull(screen.queryByRole("menu"));
    fireEvent.click(toggle);
    assert.equal(toggle.getAttribute("aria-expanded"), "true");
    fireEvent.click(screen.getByRole("menuitem", { name: "Port" }));
    assert.deepEqual(chosen, ["port"]);
    assert.isNull(screen.queryByRole("menu"));
  });

  it("can be navigated with the arrow keys", async function () {
    toggle.focus();
    fireEvent.click(toggle);
    const menu = screen.getByRole("menu");
    const focused = (name: string) =>
      waitFor(() =>
        assert.equal(
          document.activeElement,
          screen.getByRole("menuitem", { name }),
        ),
      );
    // Clicks without a pointer, like from the Enter key, focus the first item
    await focused("Port");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    await focused("Starboard");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    await focused("Port");
  });

  it("closes on Escape and returns focus to the toggle", async function () {
    toggle.focus();
    fireEvent.click(toggle);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    assert.isNull(screen.queryByRole("menu"));
    await waitFor(() => assert.equal(document.activeElement, toggle));
  });
});
