import { indexedById, sortedBy } from "./listUtils";
import type { PuzzleType } from "./models/Puzzles";
import type { TagType } from "./models/Tags";
import {
  type PuzzleGroup,
  puzzleGroupsByRelevance,
  sortPuzzlesByRelevanceWithinPuzzleGroup,
} from "./puzzle-sort-and-group";
import { computeSolvedness } from "./solvedness";

// This covers everything in a group, including its nested groups and any puzzles
// that aren't currently shown.
export interface PuzzleGroupProgress {
  // Puzzles with no expected answer aren't included in these
  solvedCount: number;
  solvableCount: number;
  solvedMetaCount: number;
  metaCount: number;
  // If the group has any metas, then solving all of them completes it.
  // Otherwise, it takes solving every puzzle.
  complete: boolean;
}

export type PuzzleListSection = {
  key: string;
  puzzles: PuzzleType[];
  subsections: PuzzleListSection[];
  suppressedTagIds: string[];
  progress?: PuzzleGroupProgress;
} & (
  | { kind: "tag"; tags: [TagType, ...TagType[]] }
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
  solvedCount: number;
  // Puzzles with an expected answer
  solvableCount: number;
  fellBackToSolved: boolean;
}

// Items with no expected answer are always shown, since they're generally
// pinned administrivia.
function isUnsolved(puzzle: PuzzleType) {
  return computeSolvedness(puzzle) !== "solved";
}

function countSolved(puzzles: Iterable<PuzzleType>) {
  let solvedCount = 0;
  let solvableCount = 0;
  for (const puzzle of puzzles) {
    const solvedness = computeSolvedness(puzzle);
    if (solvedness === "noAnswers") continue;
    solvableCount += 1;
    if (solvedness === "solved") solvedCount += 1;
  }
  return { solvedCount, solvableCount };
}

function puzzlesInGroup(group: PuzzleGroup): PuzzleType[] {
  return [...group.puzzles, ...group.subgroups.flatMap(puzzlesInGroup)];
}

function groupProgress(
  group: PuzzleGroup,
  tagsById: Map<string, TagType>,
): PuzzleGroupProgress | undefined {
  // A puzzle can be in more than one of the nested groups
  const puzzles = new Set(puzzlesInGroup(group));
  const metaTagNames = new Set(
    group.sharedTags
      .filter((tag) => tag.name.startsWith("group:"))
      .map((tag) => `meta-for:${tag.name.slice("group:".length)}`),
  );
  const metas = [...puzzles].filter((puzzle) =>
    puzzle.tags.some((id) => metaTagNames.has(tagsById.get(id)?.name ?? "")),
  );
  const { solvedCount, solvableCount } = countSolved(puzzles);
  if (solvableCount === 0) return undefined;
  const solvedMetaCount = metas.filter((meta) => !isUnsolved(meta)).length;
  return {
    solvedCount,
    solvableCount,
    solvedMetaCount,
    metaCount: metas.length,
    complete:
      metas.length > 0
        ? solvedMetaCount === metas.length
        : solvedCount === solvableCount,
  };
}

function groupSection(
  group: PuzzleGroup,
  shownIds: Set<string>,
  parentSuppressedTagIds: string[],
  tagsById: Map<string, TagType>,
): PuzzleListSection | undefined {
  const { sharedTags } = group;
  const suppressedTagIds = [
    ...parentSuppressedTagIds,
    ...sharedTags.map((tag) => tag._id),
  ];
  const puzzles = sortPuzzlesByRelevanceWithinPuzzleGroup(
    group.puzzles.filter((puzzle) => shownIds.has(puzzle._id)),
    sharedTags,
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
  const progress = groupProgress(group, tagsById);
  const [oldestTag, ...otherTags] = sharedTags;
  return oldestTag
    ? {
        kind: "tag",
        key: oldestTag._id,
        tags: [oldestTag, ...otherTags],
        puzzles,
        subsections,
        suppressedTagIds,
        progress,
      }
    : {
        kind: "ungrouped",
        key: "ungrouped",
        puzzles,
        subsections,
        suppressedTagIds,
        progress,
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
        [],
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
        [],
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
    ...countSolved(puzzles),
    fellBackToSolved,
  };
}
