import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { assert } from "chai";
import sinon from "sinon";
import { ThemeProvider } from "styled-components";
import PuzzleListControls from "../../../../../imports/client/components/PuzzleListControls";
import { lightTheme } from "../../../../../imports/client/theme";

function renderControls({
  showSolved = true,
  canManagePuzzles = true,
  operatorActionsHidden = false,
} = {}) {
  const spies = {
    onDisplayModeChange: sinon.spy(),
    onShowSolvedChange: sinon.spy(),
    onOperatorActionsHiddenChange: sinon.spy(),
  };
  render(
    <ThemeProvider theme={lightTheme}>
      <PuzzleListControls
        canUpdate={canManagePuzzles}
        canManagePuzzles={canManagePuzzles}
        displayMode="group"
        showSolved={showSolved}
        operatorActionsHidden={operatorActionsHidden}
        searchString=""
        onSearchStringChange={sinon.spy()}
        onAddPuzzle={sinon.spy()}
        {...spies}
      />
    </ThemeProvider>,
  );
  return spies;
}

describe("PuzzleListControls", function () {
  afterEach(cleanup);

  it("changes the view from the settings popover", function () {
    const spies = renderControls();
    assert.isNull(screen.queryByRole("dialog"));
    fireEvent.click(screen.getByRole("button", { name: "View settings" }));
    screen.getByRole("dialog", { name: "View settings" });

    fireEvent.click(screen.getByLabelText("Unlock order"));
    fireEvent.click(screen.getByLabelText("Show solved puzzles"));
    fireEvent.click(screen.getByLabelText("Show puzzle management UI"));
    assert.deepEqual(spies.onDisplayModeChange.args, [["unlock"]]);
    assert.deepEqual(spies.onShowSolvedChange.args, [[false]]);
    assert.deepEqual(spies.onOperatorActionsHiddenChange.args, [[true]]);
  });

  it("says when solved puzzles are hidden", function () {
    renderControls({ showSolved: false });
    screen.getByRole("button", {
      name: "View settings (solved puzzles are hidden)",
    });
  });

  it("only offers puzzle management to people who can do it", function () {
    renderControls({ canManagePuzzles: false });
    assert.isNull(screen.queryByRole("button", { name: "Add a puzzle" }));
    fireEvent.click(screen.getByRole("button", { name: "View settings" }));
    assert.isNull(
      screen.queryByRole("switch", { name: "Show puzzle management UI" }),
    );
    screen.getByRole("radiogroup", { name: "Organize by" });
  });

  it("keeps puzzle management in reach while it's turned off", function () {
    renderControls({ operatorActionsHidden: true });
    assert.isNull(screen.queryByRole("button", { name: "Add a puzzle" }));
    fireEvent.click(screen.getByRole("button", { name: "View settings" }));
    screen.getByRole("switch", { name: "Show puzzle management UI" });
  });
});
