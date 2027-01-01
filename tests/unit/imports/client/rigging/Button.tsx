import { cleanup, render } from "@testing-library/react";
import { assert } from "chai";
import { createRef } from "react";
import { Link, MemoryRouter } from "react-router";
import Button from "../../../../../imports/client/rigging/Button";

describe("Button", function () {
  afterEach(cleanup);

  it("doesn't submit forms unless asked to", function () {
    const { getByText } = render(
      <>
        <Button>default</Button>
        <Button type="submit">submit</Button>
      </>,
    );
    assert.equal(getByText("default").getAttribute("type"), "button");
    assert.equal(getByText("submit").getAttribute("type"), "submit");
  });

  it("keeps styling props out of the DOM", function () {
    const { getByText } = render(
      <Button variant="danger" size="sm" active>
        Scuttle
      </Button>,
    );
    assert.sameMembers(getByText("Scuttle").getAttributeNames(), [
      "class",
      "type",
    ]);
  });

  it("can render as a link", function () {
    const ref = createRef<HTMLAnchorElement>();
    const { getByText } = render(
      <MemoryRouter>
        <Button as={Link} to="/hunts" variant="outline-secondary" ref={ref}>
          Hunts
        </Button>
      </MemoryRouter>,
    );
    const link = getByText("Hunts");
    assert.equal(ref.current, link);
    assert.equal(link.tagName, "A");
    assert.isFalse(link.hasAttribute("type"));
    assert.isFalse(link.hasAttribute("variant"));
  });
});
