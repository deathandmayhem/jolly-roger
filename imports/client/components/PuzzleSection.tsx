import { faCaretDown } from "@fortawesome/free-solid-svg-icons/faCaretDown";
import { faCaretRight } from "@fortawesome/free-solid-svg-icons/faCaretRight";
import { faPlus } from "@fortawesome/free-solid-svg-icons/faPlus";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { type MouseEvent, useId } from "react";
import { useTranslation } from "react-i18next";
import styled, { css } from "styled-components";
import type { PuzzleListSection } from "../../lib/buildPuzzleList";
import { indexedById } from "../../lib/listUtils";
import type { TagType } from "../../lib/models/Tags";
import type { ConfiguredPermissionLevel } from "../../lib/permissions";
import type { Solvedness } from "../../lib/solvedness";
import type { PuzzleListCollapse } from "../hooks/usePuzzleListCollapse";
import Button from "../rigging/Button";
import { focusRing } from "../rigging/styling/mixins";
import { radius, tokens } from "../rigging/styling/tokens";
import PuzzleGroupStatus from "./PuzzleGroupStatus";
import PuzzleList from "./PuzzleList";
import { mediaBreakpointDown } from "./styling/responsive";
import { statusStripe } from "./styling/statusStripe";
import Tag from "./Tag";

// Matches the padding around the page
const groupSpacing = "16px";

const PuzzleGroupDiv = styled.div`
  margin-bottom: ${groupSpacing};

  /* Unlike a border on the group itself, this doesn't take up space, so
     everything inside stays on the 8px grid. The stripe is the left edge. */
  position: relative;

  &::after {
    content: "";
    position: absolute;
    inset: 0;
    border: 1px solid ${({ theme }) => theme.colors.puzzleGroupBorder};
    border-left: 0;
    pointer-events: none;
  }
`;

interface StatusProps {
  $status: Solvedness | undefined;
}

const PuzzleGroupHeader = styled.div<StatusProps>`
  ${({ $status }) => statusStripe($status)}
  display: flex;
  align-items: flex-start;
  padding: 4px 8px 4px 0;
  background-color: var(--header-background);
  cursor: pointer;

  --header-background: ${({ $status, theme }) =>
    theme.colors.puzzleGroupHeader[$status ?? "noAnswers"]};

  &:hover {
    background-color: color-mix(
      in srgb,
      var(--header-background),
      ${tokens.text} 8%
    );
  }
`;

const CollapseButton = styled.button`
  display: grid;
  place-items: center;
  flex: none;
  width: 24px;
  height: 24px;
  margin: 4px;

  /* Nudges the arrow right by 2px, to center it in the space beside the stripe */
  padding: 0 0 0 4px;
  border: 0;
  border-radius: ${radius.sm};
  background: none;
  color: inherit;

  &:focus-visible {
    ${focusRing()}
  }
`;

const PuzzleGroupLabels = styled.div`
  display: flex;
  flex-wrap: wrap;
  min-width: 0;

  /* Break up long tags rather than overlapping the button */
  overflow-wrap: anywhere;
`;

const Subsections = styled.div<StatusProps>`
  ${({ $status }) => statusStripe($status)}

  /* Contain the last group's margin, which provides the space at the bottom */
  display: flow-root;
  padding: ${groupSpacing} ${groupSpacing} 0;
`;

const SectionLabel = styled.div`
  line-height: 24px;
  margin: 4px 0;
`;

const AddPuzzleButton = styled(Button)`
  flex: none;
  margin: 4px 0 4px 4px;
  padding: 0 6px;
  line-height: 22px;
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
  onAddPuzzle,
}: {
  section: PuzzleListSection;
  collapse: PuzzleListCollapse;
  bookmarked: Set<string>;
  allTags: TagType[];
  canUpdate: boolean;
  canDestroy: boolean;
  requiredPermissionLevelToDestroy: ConfiguredPermissionLevel;
  // Opens the add puzzle form with these tag names
  onAddPuzzle?: (tags: string[]) => void;
}) => {
  const collapsed = collapse.isCollapsed(section.key);
  const labelsId = useId();
  const status =
    section.progress && (section.progress.complete ? "solved" : "unsolved");

  const { t } = useTranslation();
  const addPuzzleText = t("puzzleList.addPuzzleHere", "Add puzzle here");

  const onAddPuzzleClick = (event: MouseEvent) => {
    // Don't also collapse the group
    event.stopPropagation();
    // A puzzle needs the tags of this group and any groups it's nested in to
    // show up here, which are also the tags we hide on the group's puzzles
    const tagsById = indexedById(allTags);
    onAddPuzzle?.(
      section.suppressedTagIds.flatMap((id) => tagsById.get(id)?.name ?? []),
    );
  };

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
      {section.subsections.length > 0 && (
        <Subsections $status={status}>
          {section.subsections.map((subsection) => (
            <PuzzleSection
              key={subsection.key}
              section={subsection}
              collapse={collapse}
              bookmarked={bookmarked}
              allTags={allTags}
              canUpdate={canUpdate}
              canDestroy={canDestroy}
              requiredPermissionLevelToDestroy={
                requiredPermissionLevelToDestroy
              }
              onAddPuzzle={onAddPuzzle}
            />
          ))}
        </Subsections>
      )}
    </>
  );

  if (section.kind === "all") {
    // Without a header, there's nothing to outline if there are no puzzles
    return (
      section.puzzles.length > 0 && <PuzzleGroupDiv>{contents}</PuzzleGroupDiv>
    );
  }

  return (
    <PuzzleGroupDiv>
      <PuzzleGroupHeader
        $status={status}
        data-group-name={
          section.kind === "tag" ? section.tags[0].name : undefined
        }
        onClick={() => collapse.toggle(section.key)}
      >
        {/* Clicking this also clicks the header, which does the toggling */}
        <CollapseButton
          type="button"
          aria-expanded={!collapsed}
          aria-labelledby={labelsId}
        >
          <FontAwesomeIcon icon={collapsed ? faCaretRight : faCaretDown} />
        </CollapseButton>
        <PuzzleGroupLabels id={labelsId}>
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
            <SectionLabel>
              {`(${t("puzzleList.noGroupSpecified", "no group specified")})`}
            </SectionLabel>
          )}
          {section.kind === "deleted" && (
            <SectionLabel>
              {t(
                `puzzleList.deletedPuzzlesGroup.${requiredPermissionLevelToDestroy}`,
                defaultDeletedPuzzlesMessage[requiredPermissionLevelToDestroy],
              )}
            </SectionLabel>
          )}
        </PuzzleGroupLabels>
        {section.progress && <PuzzleGroupStatus progress={section.progress} />}
        {section.kind === "tag" && onAddPuzzle && (
          <AddPuzzleButton
            variant="outline-dark"
            size="sm"
            onClick={onAddPuzzleClick}
            aria-label={addPuzzleText}
            title={addPuzzleText}
          >
            <FontAwesomeIcon icon={faPlus} />
            <AddPuzzleButtonText>{addPuzzleText}</AddPuzzleButtonText>
          </AddPuzzleButton>
        )}
      </PuzzleGroupHeader>
      {!collapsed && contents}
    </PuzzleGroupDiv>
  );
};

export default PuzzleSection;
