import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { assert } from "chai";
import { useState } from "react";
import Modal from "../../../../../imports/client/rigging/Modal";

const Example = ({ backdrop }: { backdrop?: "static" }) => {
  const [show, setShow] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setShow(true)}>
        Open
      </button>
      <Modal show={show} onHide={() => setShow(false)} backdrop={backdrop}>
        <Modal.Header closeButton>
          <Modal.Title>Parley</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <input aria-label="Terms" onKeyDown={(e) => e.preventDefault()} />
        </Modal.Body>
      </Modal>
    </>
  );
};

describe("Modal", function () {
  afterEach(cleanup);

  const open = () => {
    const opener = screen.getByText("Open");
    opener.focus();
    fireEvent.click(opener);
    return screen.getByRole("dialog", { name: "Parley" });
  };

  it("takes focus, and gives it back when closed", async function () {
    render(<Example />);
    const dialog = open();
    await waitFor(() => assert.isTrue(dialog.contains(document.activeElement)));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    assert.isNull(screen.queryByRole("dialog"));
    await waitFor(() =>
      assert.equal(document.activeElement, screen.getByText("Open")),
    );
  });

  it("closes on Escape", function () {
    render(<Example />);
    fireEvent.keyDown(open(), { key: "Escape" });
    assert.isNull(screen.queryByRole("dialog"));
  });

  it("ignores Escape if its contents already handled it", function () {
    render(<Example />);
    open();
    fireEvent.keyDown(screen.getByLabelText("Terms"), { key: "Escape" });
    assert.isNotNull(screen.queryByRole("dialog"));
  });

  it("closes when pressing the backdrop, but not its contents", function () {
    render(<Example />);
    const dialog = open();
    fireEvent.mouseDown(screen.getByLabelText("Terms"));
    assert.isNotNull(screen.queryByRole("dialog"));
    fireEvent.mouseDown(dialog.parentElement!);
    assert.isNull(screen.queryByRole("dialog"));
  });

  it("ignores the backdrop if it's static", function () {
    render(<Example backdrop="static" />);
    fireEvent.mouseDown(open().parentElement!);
    assert.isNotNull(screen.queryByRole("dialog"));
  });
});
