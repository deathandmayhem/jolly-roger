import { Meteor } from "meteor/meteor";
import { useTracker } from "meteor/react-meteor-data";
import { faCaretDown } from "@fortawesome/free-solid-svg-icons/faCaretDown";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useCallback, useMemo } from "react";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import { useTranslation } from "react-i18next";
import { useParams, useSearchParams } from "react-router";
import styled, { css } from "styled-components";
import {
  buildPuzzleList,
  type PuzzleListSection,
} from "../../lib/buildPuzzleList";
import Bookmarks from "../../lib/models/Bookmarks";
import Hunts from "../../lib/models/Hunts";
import Puzzles from "../../lib/models/Puzzles";
import Tags from "../../lib/models/Tags";
import { userMayWritePuzzlesForHunt } from "../../lib/permission_stubs";
import puzzleActivityForHunt from "../../lib/publications/puzzleActivityForHunt";
import puzzlesForPuzzleList from "../../lib/publications/puzzlesForPuzzleList";
import {
  useHuntPuzzleListDisplayMode,
  useHuntPuzzleListShowSolved,
  useOperatorActionsHiddenForHunt,
} from "../hooks/persisted-state";
import usePuzzleListCollapse, {
  type PuzzleListCollapse,
} from "../hooks/usePuzzleListCollapse";
import useSearchQuery from "../hooks/useSearchQuery";
import useTypedSubscribe from "../hooks/useTypedSubscribe";
import { compilePuzzleMatcher } from "../search";
import HuntNav from "./HuntNav";
import PuzzleListControls from "./PuzzleListControls";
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
}: {
  huntId: string;
  canUpdate: boolean;
}) => {
  const allPuzzles = useTracker(
    () => Puzzles.find({ hunt: huntId }).fetch(),
    [huntId],
  );
  const allTags = useTracker(
    () => Tags.find({ hunt: huntId }).fetch(),
    [huntId],
  );
  const bookmarked = useTracker(() => {
    const bookmarks = Bookmarks.find({ hunt: huntId, user: Meteor.userId()! })
      .fetch()
      .map((b) => b.puzzle);
    return new Set(bookmarks);
  }, [huntId]);

  const [operatorActionsHidden, setOperatorActionsHidden] =
    useOperatorActionsHiddenForHunt(huntId);

  const deletedPuzzles = useTracker(
    () =>
      !canUpdate || operatorActionsHidden
        ? undefined
        : Puzzles.findDeleted({ hunt: huntId }).fetch(),
    [canUpdate, huntId, operatorActionsHidden],
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const searchString = searchParams.get("q") ?? "";
  const [displayMode, setDisplayMode] = useHuntPuzzleListDisplayMode(huntId);
  const [showSolved, setShowSolved] = useHuntPuzzleListShowSolved(huntId);
  const collapse = usePuzzleListCollapse(huntId, searchString !== "");

  const setSearchString = useCallback(
    (val: string) => {
      const u = new URLSearchParams(searchParams);
      if (val) {
        u.set("q", val);
      } else {
        u.delete("q");
      }

      setSearchParams(u);
    },
    [searchParams, setSearchParams],
  );

  const { query: searchQuery, error: searchError } =
    useSearchQuery(searchString);
  const matchesSearch = useMemo(
    () =>
      searchQuery ? compilePuzzleMatcher(allTags, searchQuery) : undefined,
    [searchQuery, allTags],
  );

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

  const { t } = useTranslation();

  return (
    <div>
      <PuzzleListControls
        huntId={huntId}
        tags={allTags}
        canUpdate={canUpdate}
        displayMode={displayMode}
        onDisplayModeChange={setDisplayMode}
        showSolved={showSolved}
        onShowSolvedChange={setShowSolved}
        operatorActionsHidden={operatorActionsHidden}
        onOperatorActionsHiddenChange={setOperatorActionsHidden}
        searchString={searchString}
        searchError={searchError}
        onSearchStringChange={setSearchString}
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
  const canUpdate = useTracker(
    () => userMayWritePuzzlesForHunt(Meteor.user(), hunt),
    [hunt],
  );

  const puzzlesLoading = useTypedSubscribe(puzzlesForPuzzleList, {
    huntId,
    includeDeleted: canUpdate,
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

      <PuzzleListView huntId={huntId} canUpdate={canUpdate} />
    </div>
  );
};

export default PuzzleListPage;
