import { Meteor } from "meteor/meteor";
import { useTracker } from "meteor/react-meteor-data";
import { faCaretDown } from "@fortawesome/free-solid-svg-icons/faCaretDown";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useCallback, useDeferredValue, useMemo, useRef } from "react";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import styled, { css } from "styled-components";
import {
  buildPuzzleList,
  type PuzzleListSection,
} from "../../lib/buildPuzzleList";
import Bookmarks from "../../lib/models/Bookmarks";
import Hunts from "../../lib/models/Hunts";
import Puzzles from "../../lib/models/Puzzles";
import Tags from "../../lib/models/Tags";
import {
  requiredPermissionForAction,
  userHasPermissionForAction,
} from "../../lib/permission_stubs";
import type { ConfiguredPermissionLevel } from "../../lib/permissions";
import puzzleActivityForHunt from "../../lib/publications/puzzleActivityForHunt";
import puzzlesForPuzzleList from "../../lib/publications/puzzlesForPuzzleList";
import createPuzzle from "../../methods/createPuzzle";
import {
  useHuntPuzzleListDisplayMode,
  useHuntPuzzleListShowSolved,
  useOperatorActionsHiddenForHunt,
} from "../hooks/persisted-state";
import { useMeteorUserId } from "../hooks/useMeteorUser";
import usePuzzleListCollapse, {
  type PuzzleListCollapse,
} from "../hooks/usePuzzleListCollapse";
import useSearchString from "../hooks/useSearchString";
import useTypedSubscribe from "../hooks/useTypedSubscribe";
import { compilePuzzleMatcher } from "../search";
import HuntNav from "./HuntNav";
import PuzzleListControls from "./PuzzleListControls";
import type {
  PuzzleModalFormHandle,
  PuzzleModalFormSubmitPayload,
} from "./PuzzleModalForm";
import PuzzleModalForm from "./PuzzleModalForm";
import PuzzleSection from "./PuzzleSection";
import { mediaBreakpointDown } from "./styling/responsive";

const PuzzleListToolbar = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 0.5em;
`;

const HuntNavWrapper = styled.div`
  display: none;
  ${mediaBreakpointDown(
    "sm",
    css`
      display: flex;
      width: 100%;
      margin-bottom: 8px;
    `,
  )}
`;

const anyCollapsed = (
  sections: PuzzleListSection[],
  collapse: PuzzleListCollapse,
): boolean =>
  sections.some(
    (section) =>
      collapse.isCollapsed(section.key) ||
      anyCollapsed(section.subsections, collapse),
  );

const PuzzleListView = ({
  huntId,
  canUpdate,
  canDestroy,
  requiredPermissionLevelToDestroy,
}: {
  huntId: string;
  canUpdate: boolean;
  canDestroy: boolean;
  requiredPermissionLevelToDestroy: ConfiguredPermissionLevel;
}) => {
  const allPuzzles = useTracker(
    () => Puzzles.find({ hunt: huntId }).fetch(),
    [huntId],
  );
  const allTags = useTracker(
    () => Tags.find({ hunt: huntId }).fetch(),
    [huntId],
  );
  const selfUserId = useMeteorUserId();
  const bookmarked = useTracker(() => {
    const bookmarks = Bookmarks.find({ hunt: huntId, user: selfUserId })
      .fetch()
      .map((b) => b.puzzle);
    return new Set(bookmarks);
  }, [huntId, selfUserId]);

  const [operatorActionsHidden, setOperatorActionsHidden] =
    useOperatorActionsHiddenForHunt(huntId);

  const deletedPuzzles = useTracker(
    () =>
      !canDestroy || operatorActionsHidden
        ? undefined
        : Puzzles.findDeleted({ hunt: huntId }).fetch(),
    [canDestroy, huntId, operatorActionsHidden],
  );

  const [searchString, setSearchString] = useSearchString();
  const deferredSearchString = useDeferredValue(searchString);
  const [displayMode, setDisplayMode] = useHuntPuzzleListDisplayMode(huntId);
  const [showSolved, setShowSolved] = useHuntPuzzleListShowSolved(huntId);
  const collapse = usePuzzleListCollapse(huntId, deferredSearchString !== "");

  const matchesSearch = useMemo(() => {
    const searchKeys = deferredSearchString
      .split(" ")
      .filter((key) => key.length > 0);
    return searchKeys.length > 0
      ? compilePuzzleMatcher(allTags, searchKeys)
      : undefined;
  }, [deferredSearchString, allTags]);

  const list = useMemo(
    () =>
      buildPuzzleList({
        puzzles: allPuzzles,
        deletedPuzzles,
        tags: allTags,
        bookmarked,
        matchesSearch,
        displayMode,
        showSolved,
      }),
    [
      allPuzzles,
      deletedPuzzles,
      allTags,
      bookmarked,
      matchesSearch,
      displayMode,
      showSolved,
    ],
  );

  const canExpandAllGroups =
    displayMode === "group" && anyCollapsed(list.sections, collapse);

  const addModalRef = useRef<PuzzleModalFormHandle>(null);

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

  const showAddModal = useCallback(() => {
    if (addModalRef.current) {
      addModalRef.current.show({ tags: [] });
    }
  }, []);

  const showAddModalWithTags = useCallback((tags: string[]) => {
    addModalRef.current?.show({ tags });
  }, []);

  const { t } = useTranslation();

  return (
    <div>
      {canUpdate && (
        <PuzzleModalForm
          huntId={huntId}
          tags={allTags}
          ref={addModalRef}
          onSubmit={onAdd}
        />
      )}
      <PuzzleListControls
        canUpdate={canUpdate}
        canDestroy={canDestroy}
        displayMode={displayMode}
        onDisplayModeChange={setDisplayMode}
        showSolved={showSolved}
        onShowSolvedChange={setShowSolved}
        operatorActionsHidden={operatorActionsHidden}
        onOperatorActionsHiddenChange={setOperatorActionsHidden}
        searchString={searchString}
        onSearchStringChange={setSearchString}
        onAddPuzzle={showAddModal}
      />
      <div>
        {list.fellBackToSolved && (
          <Alert variant="info">
            {t(
              "puzzleList.maybeMatchWarning",
              "No matches found in unsolved puzzles; showing matches from solved puzzles",
            )}
          </Alert>
        )}
        <PuzzleListToolbar>
          <div>
            {displayMode === "group" && (
              <Button
                variant="secondary"
                size="sm"
                disabled={!canExpandAllGroups}
                onClick={collapse.expandAll}
              >
                <FontAwesomeIcon icon={faCaretDown} />{" "}
                {t("common.expandAll", "Expand all")}
              </Button>
            )}
          </div>
          <div>
            {t(
              "puzzleList.filteredPuzzleCountMessage",
              "Showing {{retainedCount}} of {{allPuzzlesCount}} items",
              {
                retainedCount: list.shownCount,
                allPuzzlesCount: list.totalCount,
              },
            )}
          </div>
        </PuzzleListToolbar>
        {list.sections.map((section) => (
          <PuzzleSection
            key={section.key}
            section={section}
            collapse={collapse}
            bookmarked={bookmarked}
            allTags={allTags}
            canUpdate={canUpdate}
            canDestroy={canDestroy}
            requiredPermissionLevelToDestroy={requiredPermissionLevelToDestroy}
            onAddPuzzle={
              canUpdate && !operatorActionsHidden
                ? showAddModalWithTags
                : undefined
            }
          />
        ))}
      </div>
    </div>
  );
};

const PuzzleListPage = () => {
  const huntId = useParams<"huntId">().huntId!;

  // Assertion is safe because hunt is already subscribed and checked by HuntApp
  const hunt = useTracker(() => Hunts.findOne(huntId)!, [huntId]);
  const { canUpdate, canDestroy, requiredPermissionLevelToDestroy } =
    useTracker(() => {
      const user = Meteor.user();
      return {
        canUpdate: userHasPermissionForAction(user, hunt, "editPuzzles"),
        canDestroy: userHasPermissionForAction(user, hunt, "deletePuzzles"),
        requiredPermissionLevelToDestroy: requiredPermissionForAction(
          hunt,
          "deletePuzzles",
        ),
      };
    }, [hunt]);

  const puzzlesLoading = useTypedSubscribe(puzzlesForPuzzleList, {
    huntId,
    includeDeleted: canDestroy,
  });
  const loading = puzzlesLoading();

  // Don't bother including this in loading - it's ok if they trickle in
  useTypedSubscribe(puzzleActivityForHunt, { huntId });

  const { t } = useTranslation();

  return loading ? (
    <span>{t("common.loading", "loading")}...</span>
  ) : (
    <div>
      <HuntNavWrapper>
        <HuntNav />
      </HuntNavWrapper>

      <PuzzleListView
        huntId={huntId}
        canUpdate={canUpdate}
        canDestroy={canDestroy}
        requiredPermissionLevelToDestroy={requiredPermissionLevelToDestroy}
      />
    </div>
  );
};

export default PuzzleListPage;
