import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { assert } from "chai";
import { useState } from "react";
import FormCheck from "../../../../../imports/client/rigging/FormCheck";
import FormControl from "../../../../../imports/client/rigging/FormControl";
import FormGroup from "../../../../../imports/client/rigging/FormGroup";
import FormLabel from "../../../../../imports/client/rigging/FormLabel";
import FormSelect from "../../../../../imports/client/rigging/FormSelect";
import ToggleButton from "../../../../../imports/client/rigging/ToggleButton";
import ToggleButtonGroup from "../../../../../imports/client/rigging/ToggleButtonGroup";

describe("Forms", function () {
  afterEach(cleanup);

  it("associates labels with every kind of control", function () {
    render(
      <>
        <FormGroup controlId="a">
          <FormLabel>Input</FormLabel>
          <FormControl type="text" />
        </FormGroup>
        <FormGroup controlId="b">
          <FormLabel>Textarea</FormLabel>
          <FormControl as="textarea" isInvalid />
        </FormGroup>
        <FormGroup controlId="c">
          <FormLabel>Select</FormLabel>
          <FormSelect />
        </FormGroup>
        <FormCheck id="d" label="Checkbox" />
      </>,
    );
    assert.equal(screen.getByLabelText("Input").tagName, "INPUT");
    const textarea = screen.getByLabelText("Textarea");
    assert.equal(textarea.tagName, "TEXTAREA");
    assert.equal(textarea.getAttribute("aria-invalid"), "true");
    assert.equal(screen.getByLabelText("Select").tagName, "SELECT");
    assert.equal(
      screen.getByLabelText("Checkbox").getAttribute("type"),
      "checkbox",
    );
  });

  it("offers checkboxes, radio buttons, and switches", function () {
    render(
      <>
        <FormCheck id="a" label="Checkbox" />
        <FormCheck id="b" type="radio" label="Radio" />
        <FormCheck id="c" type="switch" label="Switch" />
      </>,
    );
    screen.getByRole("checkbox", { name: "Checkbox" });
    screen.getByRole("radio", { name: "Radio" });
    const toggle = screen.getByRole<HTMLInputElement>("switch", {
      name: "Switch",
    });
    fireEvent.click(toggle);
    assert.isTrue(toggle.checked);
  });

  it("toggles between buttons", function () {
    const Example = () => {
      const [side, setSide] = useState<"port" | "starboard">("port");
      return (
        <ToggleButtonGroup name="side" value={side} onChange={setSide}>
          <ToggleButton id="port" value="port">
            Port
          </ToggleButton>
          <ToggleButton id="starboard" value="starboard">
            Starboard
          </ToggleButton>
        </ToggleButtonGroup>
      );
    };
    render(<Example />);
    const isChecked = (name: string) =>
      screen.getByRole<HTMLInputElement>("radio", { name }).checked;
    assert.isTrue(isChecked("Port"));
    fireEvent.click(screen.getByText("Starboard"));
    assert.isFalse(isChecked("Port"));
    assert.isTrue(isChecked("Starboard"));
  });
});
