import { faEraser } from "@fortawesome/free-solid-svg-icons/faEraser";
import { faPlus } from "@fortawesome/free-solid-svg-icons/faPlus";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  type ComponentPropsWithRef,
  type FC,
  useCallback,
  useId,
  useRef,
} from "react";
import Button from "react-bootstrap/Button";
import ButtonToolbar from "react-bootstrap/ButtonToolbar";
import type { FormControlProps } from "react-bootstrap/FormControl";
import FormControl from "react-bootstrap/FormControl";
import FormGroup from "react-bootstrap/FormGroup";
import FormLabel from "react-bootstrap/FormLabel";
import InputGroup from "react-bootstrap/InputGroup";
import ToggleButton from "react-bootstrap/ToggleButton";
import ToggleButtonGroup from "react-bootstrap/ToggleButtonGroup";
import { useTranslation } from "react-i18next";
import styled, { css } from "styled-components";
import type { TagType } from "../../lib/models/Tags";
import createPuzzle from "../../methods/createPuzzle";
import type { PuzzleListState } from "../hooks/persisted-state";
import useFocusRefOnFindHotkey from "../hooks/useFocusRefOnFindHotkey";
import type {
  PuzzleModalFormHandle,
  PuzzleModalFormSubmitPayload,
} from "./PuzzleModalForm";
import PuzzleModalForm from "./PuzzleModalForm";
import { mediaBreakpointDown } from "./styling/responsive";

const ViewControls = styled.div<{ $canUpdate?: boolean }>`
  display: grid;
  grid-template-columns: auto auto auto 1fr;
  align-items: end;
  gap: 1em;
  margin-bottom: 1em;
  ${(props) =>
    props.$canUpdate &&
    mediaBreakpointDown(
      "xs",
      css`
        grid-template-columns: 1fr 1fr;
      `,
    )}

  @media (width < 360px) {
    /* For very narrow viewports (like iPad Split View) */
    grid-template-columns: 100%;
  }

  .btn {
    /* Inputs and Button Toolbars are not quite the same height */
    padding-top: 7px;
    padding-bottom: 7px;
  }
`;

const SearchFormGroup = styled(FormGroup)<{ $canUpdate?: boolean }>`
  grid-column: ${(props) => (props.$canUpdate ? 1 : 3)} / -1;
  ${mediaBreakpointDown(
    "sm",
    css`
      grid-column: 1 / -1;
    `,
  )}
`;

const SearchFormLabel = styled(FormLabel)<{ $canUpdate?: boolean }>`
  display: ${(props) => (props.$canUpdate ? "none" : "inline-block")};
  ${mediaBreakpointDown(
    "sm",
    css`
      display: none;
    `,
  )}
`;

const OperatorActionsFormGroup = styled(FormGroup)`
  ${mediaBreakpointDown(
    "xs",
    css`
      order: -1;
    `,
  )}
`;

const AddPuzzleFormGroup = styled(FormGroup)`
  justify-self: end;
  ${mediaBreakpointDown(
    "xs",
    css`
      justify-self: auto;
      order: -1;
    `,
  )}

  @media (width < 360px) {
    order: -2;
  }
`;

const StyledToggleButtonGroup = styled(ToggleButtonGroup)`
  @media (width < 360px) {
    width: 100%;
  }
`;

const StyledButton: FC<ComponentPropsWithRef<typeof Button>> = styled(Button)`
  @media (width < 360px) {
    width: 100%;
  }
`;

const PuzzleListControls = ({
  huntId,
  tags,
  canUpdate,
  displayMode,
  onDisplayModeChange,
  showSolved,
  onShowSolvedChange,
  operatorActionsHidden,
  onOperatorActionsHiddenChange,
  searchString,
  searchError,
  onSearchStringChange,
}: {
  huntId: string;
  tags: TagType[];
  canUpdate: boolean;
  displayMode: PuzzleListState["displayMode"];
  onDisplayModeChange: (mode: PuzzleListState["displayMode"]) => void;
  showSolved: boolean;
  onShowSolvedChange: (show: boolean) => void;
  operatorActionsHidden: boolean;
  onOperatorActionsHiddenChange: (hidden: boolean) => void;
  searchString: string;
  searchError?: string;
  onSearchStringChange: (value: string) => void;
}) => {
  const addModalRef = useRef<PuzzleModalFormHandle>(null);
  const searchBarRef = useRef<HTMLInputElement>(null);

  useFocusRefOnFindHotkey(searchBarRef);

  const setOperatorActionsHiddenString = useCallback(
    (value: string) => {
      onOperatorActionsHiddenChange(value === "hide");
    },
    [onOperatorActionsHiddenChange],
  );

  const onAdd = useCallback(
    (
      state: PuzzleModalFormSubmitPayload,
      callback: (error?: Error) => void,
    ) => {
      const { docType, ...rest } = state;
      if (!docType) {
        callback(new Error("No docType provided"));
        return;
      }

      function onAddComplete(error?: Error) {
        if (!error && addModalRef.current) {
          addModalRef.current.reset();
        }
        callback(error);
      }

      createPuzzle.call({ docType, ...rest }, onAddComplete);
    },
    [],
  );

  const onSearchInputChange: NonNullable<FormControlProps["onChange"]> =
    useCallback(
      (e) => {
        onSearchStringChange(e.currentTarget.value);
      },
      [onSearchStringChange],
    );

  const clearSearch = useCallback(() => {
    onSearchStringChange("");
  }, [onSearchStringChange]);

  const setShowSolvedString = useCallback(
    (value: string) => {
      onShowSolvedChange(value === "show");
    },
    [onShowSolvedChange],
  );

  const showAddModal = useCallback(() => {
    if (addModalRef.current) {
      addModalRef.current.show();
    }
  }, []);

  const { t } = useTranslation();

  const idPrefix = useId();

  const addPuzzleContent = canUpdate && (
    <>
      <PuzzleModalForm
        huntId={huntId}
        tags={tags}
        ref={addModalRef}
        onSubmit={onAdd}
      />
      <OperatorActionsFormGroup>
        <FormLabel>
          {t("puzzleList.operatorInterface", "Operator Interface")}
        </FormLabel>
        <ButtonToolbar>
          <StyledToggleButtonGroup
            type="radio"
            name="operator-actions"
            defaultValue="show"
            value={operatorActionsHidden ? "hide" : "show"}
            onChange={setOperatorActionsHiddenString}
          >
            <ToggleButton
              id={`${idPrefix}-operator-actions-hide-button`}
              variant="outline-info"
              value="hide"
            >
              {t("common.off", "Off")}
            </ToggleButton>
            <ToggleButton
              id={`${idPrefix}-operator-actions-show-button`}
              variant="outline-info"
              value="show"
            >
              {t("common.on", "On")}
            </ToggleButton>
          </StyledToggleButtonGroup>
        </ButtonToolbar>
      </OperatorActionsFormGroup>
      {!operatorActionsHidden && (
        <AddPuzzleFormGroup>
          <StyledButton variant="primary" onClick={showAddModal}>
            <FontAwesomeIcon icon={faPlus} />{" "}
            {t("puzzle.edit.addPuzzle", "Add a puzzle")}
          </StyledButton>
        </AddPuzzleFormGroup>
      )}
    </>
  );

  return (
    <ViewControls $canUpdate={canUpdate}>
      <FormGroup>
        <FormLabel>{t("puzzleList.organizeBy", "Organize by")}</FormLabel>
        <ButtonToolbar>
          <StyledToggleButtonGroup
            type="radio"
            name="puzzle-view"
            defaultValue="group"
            value={displayMode}
            onChange={onDisplayModeChange}
          >
            <ToggleButton
              id={`${idPrefix}-view-group-button`}
              variant="outline-info"
              value="group"
            >
              {t("puzzleList.byGroup", "Group")}
            </ToggleButton>
            <ToggleButton
              id={`${idPrefix}-view-unlock-button`}
              variant="outline-info"
              value="unlock"
            >
              {t("puzzleList.byUnlock", "Unlock")}
            </ToggleButton>
          </StyledToggleButtonGroup>
        </ButtonToolbar>
      </FormGroup>
      <FormGroup>
        <FormLabel>{t("puzzleList.solvedPuzzles", "Solved puzzles")}</FormLabel>
        <ButtonToolbar>
          <StyledToggleButtonGroup
            type="radio"
            name="show-solved"
            defaultValue="show"
            value={showSolved ? "show" : "hide"}
            onChange={setShowSolvedString}
          >
            <ToggleButton
              id={`${idPrefix}-solved-hide-button`}
              variant="outline-info"
              value="hide"
            >
              {t("common.hidden", "Hidden")}
            </ToggleButton>
            <ToggleButton
              id={`${idPrefix}-solved-show-button`}
              variant="outline-info"
              value="show"
            >
              {t("common.shown", "Shown")}
            </ToggleButton>
          </StyledToggleButtonGroup>
        </ButtonToolbar>
      </FormGroup>
      {addPuzzleContent}
      <SearchFormGroup
        $canUpdate={canUpdate}
        controlId={`${idPrefix}-puzzle-search`}
      >
        <SearchFormLabel $canUpdate={canUpdate}>
          {t("common.search", "Search")}
        </SearchFormLabel>
        <InputGroup hasValidation>
          <FormControl
            as="input"
            type="text"
            ref={searchBarRef}
            placeholder={t(
              "puzzleList.filterByPlaceholder",
              "Filter by title, answer, or tag (e.g. group:foo -solved:true)",
            )}
            value={searchString}
            onChange={onSearchInputChange}
            isInvalid={searchError !== undefined}
          />
          <Button variant="secondary" onClick={clearSearch}>
            <FontAwesomeIcon icon={faEraser} />
          </Button>
          <FormControl.Feedback type="invalid">
            {searchError}
          </FormControl.Feedback>
        </InputGroup>
      </SearchFormGroup>
    </ViewControls>
  );
};

export default PuzzleListControls;
