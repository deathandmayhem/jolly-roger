import { faSliders } from "@fortawesome/free-solid-svg-icons/faSliders";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import type { PuzzleListState } from "../hooks/persisted-state";
import Button from "../rigging/Button";
import FormCheck from "../rigging/FormCheck";
import OverlayTrigger from "../rigging/OverlayTrigger";
import Popover from "../rigging/Popover";
import { tokens, variants } from "../rigging/styling/tokens";

export interface PuzzleListViewSettingsProps {
  displayMode: PuzzleListState["displayMode"];
  onDisplayModeChange: (mode: PuzzleListState["displayMode"]) => void;
  showSolved: boolean;
  onShowSolvedChange: (show: boolean) => void;
  // Whether there are any operator actions to show or hide
  canManagePuzzles: boolean;
  operatorActionsHidden: boolean;
  onOperatorActionsHiddenChange: (hidden: boolean) => void;
}

const SettingsButton = styled(Button)`
  position: relative;
  flex: none;
  width: 40px;
  padding-inline: 0;
`;

const HiddenPuzzlesDot = styled.span`
  position: absolute;
  top: -5px;
  right: -5px;
  width: 12px;
  height: 12px;
  border: 2px solid ${tokens.body};
  border-radius: 50%;
  background-color: ${variants.warning.base};
`;

const Settings = styled(Popover.Body)`
  display: grid;
  gap: 16px;
`;

const PuzzleListViewSettings = ({
  displayMode,
  onDisplayModeChange,
  showSolved,
  onShowSolvedChange,
  canManagePuzzles,
  operatorActionsHidden,
  onOperatorActionsHiddenChange,
}: PuzzleListViewSettingsProps) => {
  const { t } = useTranslation();
  const id = useId();
  const title = t("puzzleList.viewSettings", "View settings");
  const buttonLabel = showSolved
    ? title
    : t(
        "puzzleList.viewSettingsSolvedHidden",
        "View settings (solved puzzles are hidden)",
      );

  const settings = (
    <Popover aria-label={title}>
      <Settings>
        <div role="radiogroup" aria-labelledby={`${id}-organize-by`}>
          <div id={`${id}-organize-by`}>
            {t("puzzleList.organizeBy", "Organize by")}
          </div>
          <FormCheck
            id={`${id}-group`}
            type="radio"
            name={`${id}-organize-by`}
            label={t("puzzleList.byGroup", "Group")}
            checked={displayMode === "group"}
            onChange={() => onDisplayModeChange("group")}
          />
          <FormCheck
            id={`${id}-unlock`}
            type="radio"
            name={`${id}-organize-by`}
            label={t("puzzleList.byUnlock", "Unlock order")}
            checked={displayMode === "unlock"}
            onChange={() => onDisplayModeChange("unlock")}
          />
        </div>
        <FormCheck
          id={`${id}-show-solved`}
          type="switch"
          label={t("puzzleList.showSolvedPuzzles", "Show solved puzzles")}
          checked={showSolved}
          onChange={(e) => onShowSolvedChange(e.currentTarget.checked)}
        />
        {canManagePuzzles && (
          <FormCheck
            id={`${id}-show-operator-actions`}
            type="switch"
            label={t(
              "puzzleList.showPrivilegedActions",
              "Show puzzle management UI",
            )}
            checked={!operatorActionsHidden}
            onChange={(e) =>
              onOperatorActionsHiddenChange(!e.currentTarget.checked)
            }
          />
        )}
      </Settings>
    </Popover>
  );

  return (
    <OverlayTrigger
      placement="bottom-end"
      trigger={["click"]}
      overlay={settings}
    >
      <SettingsButton
        variant="outline-secondary"
        aria-label={buttonLabel}
        title={buttonLabel}
      >
        <FontAwesomeIcon icon={faSliders} />
        {!showSolved && <HiddenPuzzlesDot />}
      </SettingsButton>
    </OverlayTrigger>
  );
};

export default PuzzleListViewSettings;
