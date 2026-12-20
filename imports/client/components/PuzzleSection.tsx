import { faCaretDown } from "@fortawesome/free-solid-svg-icons/faCaretDown";
import { faCaretRight } from "@fortawesome/free-solid-svg-icons/faCaretRight";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import type { PuzzleListSection } from "../../lib/buildPuzzleList";
import type { TagType } from "../../lib/models/Tags";
import type { ConfiguredPermissionLevel } from "../../lib/permissions";
import type { PuzzleListCollapse } from "../hooks/usePuzzleListCollapse";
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

const defaultDeletedPuzzlesMessage: Record<ConfiguredPermissionLevel, string> =
  {
    hunt_owner: "Deleted puzzles (hunt owner only)",
    operator: "Deleted puzzles (operator only)",
    member: "Deleted puzzles",
  };

const PuzzleSection = ({
  section,
  collapse,
  bookmarked,
  allTags,
  canUpdate,
  canDestroy,
  requiredPermissionLevelToDestroy,
}: {
  section: PuzzleListSection;
  collapse: PuzzleListCollapse;
  bookmarked: Set<string>;
  allTags: TagType[];
  canUpdate: boolean;
  canDestroy: boolean;
  requiredPermissionLevelToDestroy: ConfiguredPermissionLevel;
}) => {
  const collapsed = collapse.isCollapsed(section.key);

  const { t } = useTranslation();

  const contents = (
    <>
      <PuzzleList
        puzzles={section.puzzles}
        bookmarked={bookmarked}
        allTags={allTags}
        canUpdate={canUpdate}
        canDestroy={canDestroy}
        suppressTags={section.suppressedTagIds}
      />
      {section.subsections.map((subsection) => (
        <PuzzleSection
          key={subsection.key}
          section={subsection}
          collapse={collapse}
          bookmarked={bookmarked}
          allTags={allTags}
          canUpdate={canUpdate}
          canDestroy={canDestroy}
          requiredPermissionLevelToDestroy={requiredPermissionLevelToDestroy}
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
        data-group-name={
          section.kind === "tag" ? section.tags[0].name : undefined
        }
        onClick={() => collapse.toggle(section.key)}
      >
        <FontAwesomeIcon icon={collapsed ? faCaretRight : faCaretDown} />
        {section.kind === "tag" &&
          section.tags.map((tag) => (
            <Tag
              key={tag._id}
              tag={tag}
              linkToSearch={false}
              popoverRelated={false}
            />
          ))}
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
              `puzzleList.deletedPuzzlesGroup.${requiredPermissionLevelToDestroy}`,
              defaultDeletedPuzzlesMessage[requiredPermissionLevelToDestroy],
            )}
          </MutedSectionLabel>
        )}
      </PuzzleGroupHeader>
      {collapsed ? null : <PuzzleListWrapper>{contents}</PuzzleListWrapper>}
    </PuzzleGroupDiv>
  );
};

export default PuzzleSection;
