import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { assert } from "chai";
import sinon from "sinon";
import { ThemeProvider } from "styled-components";
import PuzzleSection from "../../../../../imports/client/components/PuzzleSection";
import type { PuzzleListCollapse } from "../../../../../imports/client/hooks/usePuzzleListCollapse";
import { lightTheme } from "../../../../../imports/client/theme";
import type { PuzzleListSection } from "../../../../../imports/lib/buildPuzzleList";
import type { TagType } from "../../../../../imports/lib/models/Tags";

function makeTag(name: string): TagType {
  return {
    _id: `tag_${name}`,
    name,
    hunt: "hunt_id",
    deleted: false,
    createdBy: "user",
    createdAt: new Date(1000),
    updatedBy: undefined,
    updatedAt: new Date(1000),
  };
}

const outer = makeTag("group:outer");
const innerA = makeTag("group:inner-a");
const innerB = makeTag("group:inner-b");
const allTags = [outer, innerA, innerB];

const innerSection: PuzzleListSection = {
  kind: "tag",
  key: innerA._id,
  tags: [innerA, innerB],
  puzzles: [],
  subsections: [],
  suppressedTagIds: [outer._id, innerA._id, innerB._id],
};

const outerSection: PuzzleListSection = {
  kind: "tag",
  key: outer._id,
  tags: [outer],
  puzzles: [],
  subsections: [innerSection],
  suppressedTagIds: [outer._id],
};

const ungroupedSection: PuzzleListSection = {
  kind: "ungrouped",
  key: "ungrouped",
  puzzles: [],
  subsections: [],
  suppressedTagIds: [],
};

function renderSection(
  section: PuzzleListSection,
  onAddPuzzle?: (tags: string[]) => void,
) {
  const toggle = sinon.spy();
  const collapse: PuzzleListCollapse = {
    isCollapsed: () => false,
    toggle,
    expandAll: sinon.spy(),
  };
  render(
    <ThemeProvider theme={lightTheme}>
      <PuzzleSection
        section={section}
        collapse={collapse}
        bookmarked={new Set()}
        allTags={allTags}
        canUpdate
        canDestroy={false}
        requiredPermissionLevelToDestroy="operator"
        onAddPuzzle={onAddPuzzle}
      />
    </ThemeProvider>,
  );
  return { toggle };
}

describe("PuzzleSection", function () {
  afterEach(function () {
    cleanup();
  });

  it("adds a puzzle with the tags of the group and any enclosing groups", function () {
    const onAddPuzzle = sinon.spy();
    const { toggle } = renderSection(outerSection, onAddPuzzle);

    const buttons = screen.getAllByRole("button", {
      name: "Add puzzle here",
    });
    assert.lengthOf(buttons, 2);

    fireEvent.click(buttons[0]!);
    fireEvent.click(buttons[1]!);
    assert.deepEqual(onAddPuzzle.args, [
      [["group:outer"]],
      [["group:outer", "group:inner-a", "group:inner-b"]],
    ]);
    assert.isTrue(toggle.notCalled);
  });

  it("toggles once from the header or its collapse button", function () {
    const { toggle } = renderSection(ungroupedSection);
    fireEvent.click(screen.getByText("(no group specified)"));
    fireEvent.click(screen.getByRole("button", { expanded: true }));
    assert.deepEqual(toggle.args, [["ungrouped"], ["ungrouped"]]);
  });

  it("only offers to add puzzles to tag groups", function () {
    renderSection(ungroupedSection, sinon.spy());
    assert.isNull(screen.queryByRole("button", { name: "Add puzzle here" }));
  });

  it("does not offer to add puzzles without onAddPuzzle", function () {
    renderSection(outerSection);
    assert.isNull(screen.queryByRole("button", { name: "Add puzzle here" }));
  });
});
