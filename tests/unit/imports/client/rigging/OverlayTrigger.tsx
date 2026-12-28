import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { assert } from "chai";
import OverlayTrigger from "../../../../../imports/client/rigging/OverlayTrigger";
import Popover from "../../../../../imports/client/rigging/Popover";
import Tooltip from "../../../../../imports/client/rigging/Tooltip";

describe("OverlayTrigger", function () {
  afterEach(cleanup);

  it("describes its target with a tooltip on hover", function () {
    render(
      <OverlayTrigger overlay={<Tooltip>Abandon ship</Tooltip>}>
        <button type="button">Leave</button>
      </OverlayTrigger>,
    );
    const button = screen.getByText("Leave");
    fireEvent.mouseEnter(button);
    const tooltip = screen.getByRole("tooltip");
    assert.equal(button.getAttribute("aria-describedby"), tooltip.id);
    fireEvent.mouseLeave(button);
    assert.isNull(screen.queryByRole("tooltip"));
  });

  it("keeps the target's own event handlers", function () {
    let clicks = 0;
    render(
      <OverlayTrigger
        trigger={["click"]}
        overlay={
          <Popover>
            <Popover.Body>Here be dragons</Popover.Body>
          </Popover>
        }
      >
        <button type="button" onClick={() => (clicks += 1)}>
          Map
        </button>
      </OverlayTrigger>,
    );
    fireEvent.click(screen.getByText("Map"));
    assert.equal(clicks, 1);
    assert.isNotNull(screen.queryByRole("dialog"));
  });

  it("moves focus into a popover and back", async function () {
    render(
      <OverlayTrigger
        trigger={["click"]}
        overlay={
          <Popover aria-label="Chart">
            <Popover.Body>
              <button type="button">Dig</button>
            </Popover.Body>
          </Popover>
        }
      >
        <button type="button">Map</button>
      </OverlayTrigger>,
    );
    const map = screen.getByText("Map");
    map.focus();
    fireEvent.click(map);
    screen.getByRole("dialog", { name: "Chart" });
    await waitFor(() =>
      assert.equal(document.activeElement, screen.getByText("Dig")),
    );
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => assert.equal(document.activeElement, map));
    assert.isNull(screen.queryByRole("dialog"));
  });
});
