import { indexedById, sortedBy } from "./listUtils";
import type { PuzzleType } from "./models/Puzzles";
import type { TagType } from "./models/Tags";
import {
  type PuzzleGroup,
  puzzleGroupsByRelevance,
  sortPuzzlesByRelevanceWithinPuzzleGroup,
} from "./puzzle-sort-and-group";
import { computeSolvedness } from "./solvedness";

export type PuzzleListSection = {
  key: string;
  puzzles: PuzzleType[];
  subsections: PuzzleListSection[];
  suppressedTagIds: string[];
} & (
  | { kind: "tag"; tag: TagType }
  | { kind: "bookmarked" | "ungrouped" | "deleted" | "all" }
);

export interface PuzzleListInput {
  puzzles: PuzzleType[];
  deletedPuzzles: PuzzleType[] | undefined;
  tags: TagType[];
  bookmarked: Set<string>;
  matchesSearch: ((puzzle: PuzzleType) => boolean) | undefined;
  displayMode: "group" | "unlock";
  showSolved: boolean;
}

export interface PuzzleListContents {
  sections: PuzzleListSection[];
  shownCount: number;
  totalCount: number;
  fellBackToSolved: boolean;
}

// Items with no expected answer are always shown, since they're generally
// pinned administrivia.
function isUnsolved(puzzle: PuzzleType) {
  return computeSolvedness(puzzle) !== "solved";
}

function groupSection(
  group: PuzzleGroup,
  shownIds: Set<string>,
  parentSuppressedTagIds: string[],
  tagsById: Map<string, TagType>,
): PuzzleListSection | undefined {
  const { sharedTag } = group;
  const suppressedTagIds = sharedTag
    ? [...parentSuppressedTagIds, sharedTag._id]
    : parentSuppressedTagIds;
  const puzzles = sortPuzzlesByRelevanceWithinPuzzleGroup(
    group.puzzles.filter((puzzle) => shownIds.has(puzzle._id)),
    sharedTag,
    tagsById,
  );
  const subsections = group.subgroups
    .map((subgroup) =>
      groupSection(subgroup, shownIds, suppressedTagIds, tagsById),
    )
    .filter((section) => section !== undefined);
  if (puzzles.length === 0 && subsections.length === 0) {
    return undefined;
  }
  return sharedTag
    ? {
        kind: "tag",
        key: sharedTag._id,
        tag: sharedTag,
        puzzles,
        subsections,
        suppressedTagIds,
      }
    : {
        kind: "ungrouped",
        key: "ungrouped",
        puzzles,
        subsections,
        suppressedTagIds,
      };
}

const noSuppressedTagIds: string[] = [];

export function buildPuzzleList({
  puzzles,
  deletedPuzzles,
  tags,
  bookmarked,
  matchesSearch,
  displayMode,
  showSolved,
}: PuzzleListInput): PuzzleListContents {
  const tagsById = indexedById(tags);

  const filterBySearch = (list: PuzzleType[]) =>
    matchesSearch ? list.filter(matchesSearch) : list;

  const filterBySolved = (list: PuzzleType[]) => {
    const unsolved = list.filter(isUnsolved);
    return showSolved || unsolved.length === 0 ? list : unsolved;
  };

  const shown = filterBySolved(filterBySearch(puzzles));
  const fellBackToSolved =
    !showSolved && shown.length > 0 && !shown.some(isUnsolved);

  const sections: PuzzleListSection[] = [
    {
      kind: "bookmarked",
      key: "bookmarked",
      puzzles: sortPuzzlesByRelevanceWithinPuzzleGroup(
        shown.filter((puzzle) => bookmarked.has(puzzle._id)),
        undefined,
        tagsById,
      ),
      subsections: [],
      suppressedTagIds: noSuppressedTagIds,
    },
  ];

  switch (displayMode) {
    case "group": {
      const shownIds = new Set(shown.map((puzzle) => puzzle._id));
      // We group and sort all puzzles first, and only filter afterward, so
      // that hiding some puzzles doesn't change how groups nest or the order
      // they appear in.
      sections.push(
        ...puzzleGroupsByRelevance(puzzles, tags)
          .map((group) =>
            groupSection(group, shownIds, noSuppressedTagIds, tagsById),
          )
          .filter((section) => section !== undefined),
      );
      break;
    }
    case "unlock":
      sections.push({
        kind: "all",
        key: "all",
        puzzles: sortedBy(shown, (puzzle) => puzzle.createdAt),
        subsections: [],
        suppressedTagIds: noSuppressedTagIds,
      });
      break;
    default:
      displayMode satisfies never;
  }

  if (deletedPuzzles) {
    sections.push({
      kind: "deleted",
      key: "deleted",
      puzzles: sortPuzzlesByRelevanceWithinPuzzleGroup(
        filterBySolved(filterBySearch(deletedPuzzles)),
        undefined,
        tagsById,
      ),
      subsections: [],
      suppressedTagIds: noSuppressedTagIds,
    });
  }

  return {
    sections: sections.filter(
      (section) => section.puzzles.length > 0 || section.subsections.length > 0,
    ),
    shownCount: shown.length,
    totalCount: puzzles.length,
    fellBackToSolved,
  };
}
