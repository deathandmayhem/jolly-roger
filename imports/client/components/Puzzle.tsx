import { faCheck } from "@fortawesome/free-solid-svg-icons/faCheck";
import { faEdit } from "@fortawesome/free-solid-svg-icons/faEdit";
import { faMinus } from "@fortawesome/free-solid-svg-icons/faMinus";
import { faPuzzlePiece } from "@fortawesome/free-solid-svg-icons/faPuzzlePiece";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React, { useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import styled, { css, useTheme } from "styled-components";
import { difference, indexedById } from "../../lib/listUtils";
import type { PuzzleType } from "../../lib/models/Puzzles";
import type { TagType } from "../../lib/models/Tags";
import type { Solvedness } from "../../lib/solvedness";
import { computeSolvedness } from "../../lib/solvedness";
import updatePuzzle from "../../methods/updatePuzzle";
import { useOperatorActionsHiddenForHunt } from "../hooks/persisted-state";
import Button from "../rigging/Button";
import ButtonGroup from "../rigging/ButtonGroup";
import { variants } from "../rigging/styling/tokens";
import BookmarkButton from "./BookmarkButton";
import PuzzleActivity from "./PuzzleActivity";
import PuzzleAnswer from "./PuzzleAnswer";
import PuzzleDeleteModal from "./PuzzleDeleteModal";
import type { PuzzleModalFormSubmitPayload } from "./PuzzleModalForm";
import PuzzleModalForm from "./PuzzleModalForm";
import { mediaBreakpointDown } from "./styling/responsive";
import { statusStripe } from "./styling/statusStripe";
import TagList from "./TagList";

// Let the eye skip over solved puzzles, but show them in full when in use. The
// columns below apply these.
const solvedRowFade = css`
  &:not(:hover, :focus-within) {
    --row-opacity: 0.7;
    --row-filter: saturate(25%);
    --tags-opacity: 0.85;
    --tags-filter: saturate(60%);
    --answer-opacity: 0.8;
  }
`;

const PuzzleDiv = styled.div<{
  $solvedness: Solvedness;
}>`
  background-color: ${({ $solvedness, theme }) =>
    theme.colors.puzzleRow[$solvedness]};
  ${({ $solvedness }) => statusStripe($solvedness)}
  ${({ $solvedness }) => $solvedness === "solved" && solvedRowFade}
  display: flex;
  flex-direction: row;
  align-items: first baseline;
  justify-content: flex-start;
  line-height: 24px;
  padding: 8px 6px;

  /* Unlike a border, this doesn't add to the height */
  box-shadow: inset 0 -1px ${({ theme }) => theme.colors.border};
  ${mediaBreakpointDown(
    "xs",
    css`
      flex-wrap: wrap;
    `,
  )}
`;

const PuzzleColumn = styled.div`
  padding: 0 2px;
  display: inline-block;
  flex: none;
  overflow: hidden;
  opacity: var(--row-opacity, 1);
  filter: var(--row-filter, none);
`;

const PuzzleControlButtonsColumn = styled(PuzzleColumn)`
  display: flex;
  align-self: flex-start;
  order: -1;
`;

const controlButtonStyle = css`
  /* Resize button to fit in one line-height */
  display: block;
  height: 24px;
  width: 24px;
  padding: 0;
`;

const StyledButton = styled(Button)`
  ${controlButtonStyle}
`;

const StyledBookmarkButton = styled(BookmarkButton)`
  ${controlButtonStyle}
`;

const PuzzleTitleColumn = styled(PuzzleColumn)`
  /* Fade the title, but not its checkmark */
  opacity: 1;
  filter: none;

  > a {
    opacity: var(--row-opacity, 1);
    filter: var(--row-filter, none);
  }

  flex: 4;
  overflow-wrap: break-word;
  order: -1;
`;

const SolvedCheck = styled.span`
  position: relative;
  color: ${variants.success.accent};
`;

const ScreenReaderText = styled.span`
  position: absolute;
  width: 1px;
  overflow: hidden;
  clip-path: inset(50%);
`;

const PuzzleActivityColumn = styled(PuzzleColumn)`
  width: 11rem;
  text-align: right;

  /* Its text is smaller, so aligning baselines would make the row taller */
  margin-top: -1px;
  ${mediaBreakpointDown(
    "xs",
    css`
      /* Push to take whole row in narrow views */
      flex: 0 0 100%;
      margin-top: 0;
    `,
  )}
`;

const PuzzleLinkColumn = styled(PuzzleColumn)`
  width: 26px;
  text-align: center;
  ${mediaBreakpointDown(
    "xs",
    css`
      order: -1;
    `,
  )}
`;

const PuzzleAnswerColumn = styled(PuzzleColumn)`
  opacity: var(--answer-opacity, 1);
  filter: none;
  flex: 3;
  ${mediaBreakpointDown(
    "xs",
    css`
      /* Push to take whole row in narrow views */
      flex: 0 0 100%;
    `,
  )}
`;

const TagListColumn = styled(TagList)`
  opacity: var(--tags-opacity, 1);
  filter: var(--tags-filter, none);
  padding: 0 2px;
  display: inline-block;
  flex: 3;
  margin: -4px -4px -4px 0;
  ${mediaBreakpointDown(
    "xs",
    css`
      flex: 0 0 100%;
    `,
  )}
`;

const Puzzle = React.memo(
  ({
    puzzle,
    bookmarked,
    allTags,
    canUpdate,
    canDestroy,
    suppressTags,
  }: {
    puzzle: PuzzleType;
    bookmarked: boolean;
    // All tags associated with the hunt.
    allTags: TagType[];
    canUpdate: boolean;
    canDestroy: boolean;
    suppressTags?: string[];
  }) => {
    const [operatorActionsHidden] = useOperatorActionsHiddenForHunt(
      puzzle.hunt,
    );
    const showEdit = canUpdate && !operatorActionsHidden;
    const showDestroy = canDestroy && !operatorActionsHidden && !puzzle.deleted;

    // Generating the edit modals for all puzzles is expensive, so we do it
    // lazily. The first time the modal button is clicked, we change this state
    // variable, which causes us to mount a new modal, which is set to open on
    // mount. Subsequent times, we just open the existing modal.
    const [showEditModal, setShowEditModal] = useState(false);
    const editModalRef =
      useRef<React.ComponentRef<typeof PuzzleModalForm>>(null);
    const [renderDeleteModal, setRenderDeleteModal] = useState(false);
    const deleteModalRef =
      useRef<React.ComponentRef<typeof PuzzleDeleteModal>>(null);

    // Whichever button leads to deleting the puzzle
    const deleteOpenerRef = useRef<HTMLButtonElement>(null);

    const onEdit = useCallback(
      (
        state: PuzzleModalFormSubmitPayload,
        callback: (error?: Error) => void,
      ) => {
        const { huntId: _huntId, docType: _docType, ...rest } = state;
        updatePuzzle.call({ puzzleId: puzzle._id, ...rest }, callback);
      },
      [puzzle._id],
    );

    const onShowEditModal = useCallback(() => {
      if (showEditModal && editModalRef.current) {
        editModalRef.current.show();
      } else {
        setShowEditModal(true);
      }
    }, [showEditModal]);
    const onShowDeleteModal = useCallback(() => {
      if (renderDeleteModal && deleteModalRef.current) {
        deleteModalRef.current.show();
      } else {
        setRenderDeleteModal(true);
      }
    }, [renderDeleteModal]);

    const theme = useTheme();

    const { t } = useTranslation();

    const editButton = useMemo(() => {
      if (!showEdit) {
        return null;
      }
      return (
        <StyledButton
          ref={deleteOpenerRef}
          onClick={onShowEditModal}
          variant={theme.basicMode}
          size="sm"
          title={`${t("puzzle.edit.editPuzzle", "Edit puzzle")}...`}
        >
          <FontAwesomeIcon icon={faEdit} />
        </StyledButton>
      );
    }, [showEdit, onShowEditModal, theme.basicMode, t]);
    // This is normally in the edit form, but not everyone can get to that
    const deleteButton = useMemo(() => {
      if (!showDestroy || showEdit) {
        return null;
      }
      return (
        <StyledButton
          ref={deleteOpenerRef}
          onClick={onShowDeleteModal}
          variant={theme.basicMode}
          size="sm"
          title={`${t("puzzle.delete.deletePuzzle", "Delete puzzle")}...`}
        >
          <FontAwesomeIcon icon={faMinus} />
        </StyledButton>
      );
    }, [showDestroy, showEdit, onShowDeleteModal, theme.basicMode, t]);

    // id, title, answer, tags
    const linkTarget = `/hunts/${puzzle.hunt}/puzzles/${puzzle._id}`;
    const tagIndex = indexedById(allTags);
    const shownTags = difference(puzzle.tags, suppressTags ?? []);
    const ownTags = shownTags
      .map((tagId) => {
        return tagIndex.get(tagId);
      })
      .filter<TagType>((t): t is TagType => t !== undefined);

    const solvedness = computeSolvedness(puzzle);
    const answers = puzzle.answers.map((answer, i) => {
      return (
        <PuzzleAnswer
          key={`${i}-${answer}`}
          answer={answer}
          breakable
          indented
        />
      );
    });

    const solvedText = t("puzzleList.solved", "Solved");

    return (
      <PuzzleDiv $solvedness={solvedness}>
        {showEditModal ? (
          <PuzzleModalForm
            key={puzzle._id}
            ref={editModalRef}
            puzzle={puzzle}
            huntId={puzzle.hunt}
            tags={allTags}
            onSubmit={onEdit}
            onDelete={showDestroy ? onShowDeleteModal : undefined}
            showOnMount
          />
        ) : null}
        {renderDeleteModal && (
          <PuzzleDeleteModal
            ref={deleteModalRef}
            puzzle={puzzle}
            returnFocus={deleteOpenerRef}
          />
        )}
        <PuzzleControlButtonsColumn>
          <ButtonGroup>
            <StyledBookmarkButton
              puzzleId={puzzle._id}
              bookmarked={bookmarked}
              variant={theme.basicMode}
              size="sm"
            />
            {editButton}
            {deleteButton}
          </ButtonGroup>
        </PuzzleControlButtonsColumn>
        <PuzzleTitleColumn>
          <Link to={linkTarget}>{puzzle.title}</Link>
          {solvedness === "solved" && (
            <>
              {/* Keep the check on the same line as the end of the title */}
              {"\u00A0"}
              <SolvedCheck title={solvedText}>
                <FontAwesomeIcon icon={faCheck} />
                <ScreenReaderText>{solvedText}</ScreenReaderText>
              </SolvedCheck>
            </>
          )}
        </PuzzleTitleColumn>
        <PuzzleActivityColumn>
          {solvedness === "unsolved" && (
            <PuzzleActivity
              huntId={puzzle.hunt}
              puzzleId={puzzle._id}
              unlockTime={puzzle.createdAt}
            />
          )}
        </PuzzleActivityColumn>
        <PuzzleLinkColumn>
          {puzzle.url ? (
            <span>
              <a
                href={puzzle.url}
                target="_blank"
                rel="noopener noreferrer"
                title={t("puzzleList.openPuzzle", "Open the puzzle")}
                aria-label={t("puzzleList.openPuzzle", "Open the puzzle")}
              >
                <FontAwesomeIcon icon={faPuzzlePiece} />
              </a>
            </span>
          ) : null}
        </PuzzleLinkColumn>
        <PuzzleAnswerColumn>{answers}</PuzzleAnswerColumn>
        <TagListColumn
          puzzle={puzzle}
          tags={ownTags}
          linkToSearch
          popoverRelated={false}
        />
      </PuzzleDiv>
    );
  },
);

export default Puzzle;
