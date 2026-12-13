import { faCaretDown } from "@fortawesome/free-solid-svg-icons/faCaretDown";
import { faCaretRight } from "@fortawesome/free-solid-svg-icons/faCaretRight";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import type { PuzzleListSection } from "../../lib/buildPuzzleList";
import type { TagType } from "../../lib/models/Tags";
import { useHuntPuzzleListCollapseGroup } from "../hooks/persisted-state";
import PuzzleList from "./PuzzleList";
import Tag from "./Tag";

const PuzzleGroupDiv = styled.div`
  &:not(:last-child) {
    margin-bottom: 16px;
  }
`;

const PuzzleGroupHeader = styled.div`
  display: block;

  &:hover {
    cursor: pointer;
  }

  min-height: 32px;
`;

const PuzzleListWrapper = styled.div`
  padding-left: 1.25em;
`;

const SectionLabel = styled.div`
  display: inline-flex;
  align-items: center;
  line-height: 24px;
  margin: 2px 4px 2px 0;
  padding: 0 6px;
`;

const MutedSectionLabel = styled(SectionLabel)`
  color: #808080;
`;

const PuzzleSection = ({
  huntId,
  section,
  searching,
  bookmarked,
  allTags,
  canUpdate,
}: {
  huntId: string;
  section: PuzzleListSection;
  searching: boolean;
  bookmarked: Set<string>;
  allTags: TagType[];
  canUpdate: boolean;
}) => {
  const [persistentCollapsed, setPersistentCollapsed] =
    useHuntPuzzleListCollapseGroup(huntId, section.key);
  const [nonPersistentCollapsed, setNonPersistentCollapsed] = useState(false);
  const lastSearching = useRef(searching);
  useEffect(() => {
    if (searching !== lastSearching.current) {
      lastSearching.current = searching;
      setNonPersistentCollapsed(false);
    }
  }, [searching]);
  const toggleCollapse = useCallback(() => {
    if (searching) {
      setNonPersistentCollapsed((prevCollapsed) => !prevCollapsed);
    } else {
      setPersistentCollapsed((prevCollapsed) => !prevCollapsed);
    }
  }, [setPersistentCollapsed, searching]);
  const collapsed = searching ? nonPersistentCollapsed : persistentCollapsed;

  const { t } = useTranslation();

  const contents = (
    <>
      <PuzzleList
        puzzles={section.puzzles}
        bookmarked={bookmarked}
        allTags={allTags}
        canUpdate={canUpdate}
        suppressTags={section.suppressedTagIds}
      />
      {section.subsections.map((subsection) => (
        <PuzzleSection
          key={subsection.key}
          huntId={huntId}
          section={subsection}
          searching={searching}
          bookmarked={bookmarked}
          allTags={allTags}
          canUpdate={canUpdate}
        />
      ))}
    </>
  );

  if (section.kind === "all") {
    return contents;
  }

  return (
    <PuzzleGroupDiv>
      <PuzzleGroupHeader
        data-group-name={section.kind === "tag" ? section.tag.name : undefined}
        onClick={toggleCollapse}
      >
        <FontAwesomeIcon icon={collapsed ? faCaretRight : faCaretDown} />
        {section.kind === "tag" && (
          <Tag tag={section.tag} linkToSearch={false} popoverRelated={false} />
        )}
        {section.kind === "bookmarked" && (
          <SectionLabel>
            {t("puzzleList.bookmarked", "Bookmarked")}
          </SectionLabel>
        )}
        {section.kind === "ungrouped" && (
          <MutedSectionLabel>
            {`(${t("puzzleList.noGroupSpecified", "no group specified")})`}
          </MutedSectionLabel>
        )}
        {section.kind === "deleted" && (
          <MutedSectionLabel>
            {t(
              "puzzleList.deletedPuzzlesGroup",
              "Deleted puzzles (operator only)",
            )}
          </MutedSectionLabel>
        )}
      </PuzzleGroupHeader>
      {collapsed ? null : <PuzzleListWrapper>{contents}</PuzzleListWrapper>}
    </PuzzleGroupDiv>
  );
};

export default PuzzleSection;
