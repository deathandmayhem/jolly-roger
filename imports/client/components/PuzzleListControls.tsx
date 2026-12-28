import { faPlus } from "@fortawesome/free-solid-svg-icons/faPlus";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";
import styled, { css } from "styled-components";
import Button from "../rigging/Button";
import type { PuzzleListViewSettingsProps } from "./PuzzleListViewSettings";
import PuzzleListViewSettings from "./PuzzleListViewSettings";
import SearchInput from "./SearchInput";
import { mediaBreakpointDown } from "./styling/responsive";

const Controls = styled.div`
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
`;

const AddPuzzleButton = styled(Button)`
  flex: none;
  ${mediaBreakpointDown(
    "xs",
    css`
      width: 40px;
      padding-inline: 0;
    `,
  )}
`;

const AddPuzzleButtonText = styled.span`
  margin-left: 4px;
  ${mediaBreakpointDown(
    "xs",
    css`
      display: none;
    `,
  )}
`;

const PuzzleListControls = ({
  canUpdate,
  searchString,
  onSearchStringChange,
  onAddPuzzle,
  ...viewSettings
}: {
  canUpdate: boolean;
  searchString: string;
  onSearchStringChange: (value: string) => void;
  onAddPuzzle: () => void;
} & PuzzleListViewSettingsProps) => {
  const { t } = useTranslation();
  const addPuzzleText = t("puzzle.edit.addPuzzle", "Add a puzzle");

  return (
    <Controls>
      <SearchInput
        aria-label={t("common.search", "Search")}
        placeholder={t(
          "puzzleList.filterByPlaceholder",
          "Filter by title, answer, or tag",
        )}
        captureFind
        value={searchString}
        onChange={onSearchStringChange}
      />
      <PuzzleListViewSettings {...viewSettings} />
      {canUpdate && !viewSettings.operatorActionsHidden && (
        <AddPuzzleButton
          variant="primary"
          onClick={onAddPuzzle}
          aria-label={addPuzzleText}
          title={addPuzzleText}
        >
          <FontAwesomeIcon icon={faPlus} />
          <AddPuzzleButtonText>{addPuzzleText}</AddPuzzleButtonText>
        </AddPuzzleButton>
      )}
    </Controls>
  );
};

export default PuzzleListControls;
