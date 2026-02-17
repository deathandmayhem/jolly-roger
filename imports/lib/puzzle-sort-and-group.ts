import { indexedBy } from "./listUtils";
import type { PuzzleType } from "./models/Puzzles";
import type { TagType } from "./models/Tags";
import { computeSolvedness } from "./solvedness";

interface PuzzleGroup {
  sharedTags: TagType[];
  puzzles: PuzzleType[];
  subgroups: PuzzleGroup[];
}

// InternalPuzzleGroup is an internal mutable type that's used when building the set of groups.
class InternalPuzzleGroup {
  // The tag that this grouping is built around
  tag?: TagType;
  // Additional tags that all puzzles in this group share
  additionalTags: Set<TagType>;
  // The IDs of all puzzles within this group
  allPuzzles: Set<PuzzleType>;
  // The IDs of puzzles that are part of this group and not a parent group
  rootPuzzles: Set<PuzzleType>;
  // Groups nested under this one
  subgroups: InternalPuzzleGroup[];
  interestingness: number;

  constructor({
    tag,
    additionalTags = new Set<TagType>(),
    allPuzzles = undefined,
    rootPuzzles,
    subgroups = [],
    interestingness = 0,
  }: {
    tag?: TagType;
    additionalTags?: Set<TagType>;
    allPuzzles?: Set<PuzzleType>;
    rootPuzzles: Set<PuzzleType>;
    subgroups?: InternalPuzzleGroup[];
    interestingness?: number;
  }) {
    this.tag = tag;
    this.additionalTags = additionalTags;
    this.rootPuzzles = rootPuzzles;
    this.allPuzzles =
      allPuzzles !== undefined ? allPuzzles : new Set(rootPuzzles);
    this.subgroups = subgroups;
    this.interestingness = interestingness;
  }

  // All tags shared by this group: its main tag (if any) followed by its additional tags.
  allTags(): TagType[] {
    return this.tag
      ? [this.tag, ...this.additionalTags]
      : [...this.additionalTags];
  }
}

function puzzleInterestingness(
  puzzle: PuzzleType,
  indexedTags: Map<string, TagType>,
  groups: string[],
): number {
  // If the shared tag for this group is group:<something>, then group will equal '<something>', and
  // we wish to sort a puzzle named 'meta-for:<something>' at the top.
  const metaFors = new Set(groups.map((group) => `meta-for:${group}`));
  let isAdministrivia = false;
  let isGroup = false;
  let minScore = 0;

  puzzle.tags.forEach((tagId) => {
    const tag = indexedTags.get(tagId);

    if (tag) {
      // Sometimes tag IDs load on puzzles before the Tag documents make it to the client.  In this
      // case, tag will wind up undefined.  It'll get fixed on rerender as soon as the tag object
      // loads, so just pretend that tag doesn't exist if the join from id -> Tag object here
      // comes back undefined.

      if (tag.name.lastIndexOf("group:", 0) === 0) {
        isGroup = true;
      }

      if (tag.name === "administrivia") {
        // First comes any administrivia
        minScore = Math.min(-4, minScore);
        isAdministrivia = true;
      } else if (metaFors.has(tag.name)) {
        // Matching meta gets sorted top.
        minScore = Math.min(-3, minScore);
      } else if (tag.name === "is:metameta") {
        // Metameta sorts above meta.
        minScore = Math.min(-2, minScore);
      } else if (
        tag.name === "is:meta" ||
        tag.name.lastIndexOf("meta-for:", 0) === 0
      ) {
        // Meta sorts above non-meta.
        minScore = Math.min(-1, minScore);
      }
    }
  });
  // Sort general administrivia above administrivia with a group
  if (isAdministrivia && !isGroup) {
    minScore = Math.min(-5, minScore);
  }

  return minScore;
}

function interestingnessOfGroup(
  puzzles: Set<PuzzleType>,
  sharedTags: TagType[],
  indexedTags: Map<string, TagType>,
) {
  // Rough idea: sort, from top to bottom:
  // -3 administrivia always floats to the top
  // -2 Group with unsolved puzzle with matching meta-for:<this group>
  // -1 Group with some other unsolved is:meta or meta-for:*  puzzle
  //  0 Groups with no metas yet and at least one unsolved puzzle
  //  1 Ungrouped puzzles
  //  2 Groups with at least one matching meta-for:<this group> with all
  //    matching meta-for:<this group> puzzles solved
  //  3 Groups with no unsolved puzzles

  // ungrouped puzzles go after groups, esp. after groups with a known unsolved meta.
  // Guarantees that if ia === ib, then sharedTag exists.
  if (sharedTags.length === 0) return 1;

  if (sharedTags.some((tag) => tag.name === "administrivia")) {
    return -3;
  }

  // Look for a puzzle with meta-for:(this group's shared tag)
  const metaFors = new Set(
    sharedTags
      .filter((tag) => tag.name.startsWith("group:"))
      .map((tag) => `meta-for:${tag.name.slice("group:".length)}`),
  );

  let hasSolvedMetaForSharedGroup = false;
  let hasUnsolvedMetaForSharedGroup = false;
  let hasUnsolvedOtherMeta = false;
  let hasUnsolvedPuzzles = false;
  puzzles.forEach((puzzle) => {
    const solvedness = computeSolvedness(puzzle);
    if (solvedness === "unsolved") {
      hasUnsolvedPuzzles = true;
    }
    puzzle.tags.forEach((tagId) => {
      const tag = indexedTags.get(tagId);

      if (tag) {
        // tag may be undefined if we get tag IDs before the new Tag arrives from the server;
        // ignore such tags for sorting purposes

        if (metaFors.has(tag.name)) {
          // This puzzle is meta-for: the group.
          if (solvedness === "solved") {
            hasSolvedMetaForSharedGroup = true;
          } else {
            hasUnsolvedMetaForSharedGroup = true;
          }
        } else if (
          (tag.name === "is:meta" ||
            tag.name.lastIndexOf("meta-for:", 0) === 0) &&
          solvedness === "unsolved"
        ) {
          hasUnsolvedOtherMeta = true;
        }
      }
    });
  });

  if (!hasUnsolvedPuzzles) return 3;
  if (hasUnsolvedMetaForSharedGroup) return -2;
  if (hasUnsolvedOtherMeta) return -1;
  if (hasSolvedMetaForSharedGroup) return 2;
  return 0;
}

function compareGroups(a: InternalPuzzleGroup, b: InternalPuzzleGroup): number {
  // Sort groups by interestingness.
  const ia = a.interestingness;
  const ib = b.interestingness;
  if (ia !== ib) return ia - ib;
  // Within an interestingness class, sort tags by creation date, which should
  // roughly match hunt order.
  if (!b.tag) return -1;
  if (!a.tag) return 1;
  return a.tag.createdAt.getTime() - b.tag.createdAt.getTime();
}

function sortGroups(groups: InternalPuzzleGroup[]) {
  groups.forEach((group) => {
    sortGroups(group.subgroups);
  });
  groups.sort((a, b) => compareGroups(a, b));
}

function sortPuzzlesByRelevanceWithinPuzzleGroup(
  puzzles: PuzzleType[],
  sharedTags: TagType[],
  indexedTags: Map<string, TagType>,
) {
  const groups = sharedTags
    .filter((tag) => tag.name.startsWith("group:"))
    .map((tag) => tag.name.slice("group:".length));
  const sortedPuzzles = puzzles.slice(0);
  sortedPuzzles.sort((a, b) => {
    const ia = puzzleInterestingness(a, indexedTags, groups);
    const ib = puzzleInterestingness(b, indexedTags, groups);
    if (ia !== ib) {
      return ia - ib;
    } else {
      // Sort puzzles by creation time otherwise.
      return +a.createdAt - +b.createdAt;
    }
  });
  return sortedPuzzles;
}

// Collocation is a sparse collocation matrix, tracking the overlap between
// tagged sets.
class Collocation<T> {
  data: Map<string, Map<string, Set<T>>>;

  constructor() {
    this.data = new Map<string, Map<string, Set<T>>>();
  }

  // Mark a value as belonging to groups a and b.
  add(a: string, b: string, value: T) {
    this.get(a, b).add(value);
  }

  // normalize indices so that the first is always the earlier one
  _normalize(a: string, b?: string): [string, string] {
    if (b === undefined) return [a, a];
    if (b < a) return [b, a];
    return [a, b];
  }

  // Get the (mutable) set of items belonging to both a and b, or all items
  // belonging to a if b is not provided. This creates an entry in the sparse
  // matrix if one doesn't already exist.
  get(a: string, b?: string): Set<T> {
    // oxlint-disable-next-line no-param-reassign
    [a, b] = this._normalize(a, b);
    let cola = this.data.get(a);
    if (cola === undefined) {
      cola = new Map<string, Set<T>>();
      this.data.set(a, cola);
    }
    let items = cola.get(b);
    if (items === undefined) {
      items = new Set<T>();
      cola.set(b, items);
    }
    return items;
  }

  // Iterate over all keys in this collocation.
  keys(): MapIterator<string> {
    return this.data.keys();
  }

  // Count the number of elements belonging to both a and b, or the total number
  // belonging to a if b is not provided.
  count(a: string, b?: string): number {
    // oxlint-disable-next-line no-param-reassign
    [a, b] = this._normalize(a, b);
    return this.data.get(a)?.get(b)?.size || 0;
  }
}

// Processor for assigning puzzles into groups
class Grouper {
  tagsByID: Map<string, TagType>;
  tagsByName: Map<string, TagType>;
  puzzlesByID: Map<string, PuzzleType>;
  nest: boolean;
  merge: boolean;

  constructor(
    allPuzzles: PuzzleType[],
    allTags: TagType[],
    // If set, groups entirely contained in other groups will be nested within them
    nest = true,
    // If set, groups with identical members will be merged into a single group
    merge = true,
  ) {
    this.tagsByID = indexedBy(allTags, "_id");
    this.puzzlesByID = indexedBy(allPuzzles, "_id");
    this.tagsByName = indexedBy(allTags, "name", true);
    this.nest = nest;
    this.merge = merge;
  }

  // Compute interestingness of puzzle groups
  applyInterestingness(g: InternalPuzzleGroup) {
    g.interestingness = interestingnessOfGroup(
      g.allPuzzles,
      g.allTags(),
      this.tagsByID,
    );
    g.subgroups.forEach((sg) => this.applyInterestingness(sg));
  }

  groupPuzzlesByTag(
    puzzles: Set<PuzzleType>,
    facet = "group",
  ): [InternalPuzzleGroup[], Set<PuzzleType>] {
    // sparse collocation matrix tracks which tags overlap with other tags
    const colloc = new Collocation<PuzzleType>();
    const ungroupedPuzzles = new Set<PuzzleType>();
    // Build the collocation matrix
    puzzles.forEach((puzzle) => {
      const groups: string[] = [];
      puzzle.tags.forEach((tagID) => {
        const tag = this.tagsByID.get(tagID);
        if (tag?.name.startsWith(`${facet}:`) && !groups.includes(tagID)) {
          groups.push(tagID);
        }
      });
      if (groups.length === 0) {
        ungroupedPuzzles.add(puzzle);
      } else {
        groups.forEach((tag1, index) => {
          groups.slice(index).forEach((tag2) => {
            colloc.add(tag1, tag2, puzzle);
          });
        });
      }
    });

    const groups: InternalPuzzleGroup[] = Array.from(
      colloc.keys(),
      (tag) =>
        new InternalPuzzleGroup({
          tag: this.tagsByID.get(tag)!,
          allPuzzles: colloc.get(tag),
          rootPuzzles: new Set<PuzzleType>(colloc.get(tag)),
        }),
    );

    const topLevelGroups: InternalPuzzleGroup[] = [];
    if (this.nest) {
      // Sort grouplets by size
      groups.sort((a, b) => a.allPuzzles.size - b.allPuzzles.size);
      groups.forEach((first, i) => {
        const id1 = first.tag?._id || "<no tag>";
        const size = colloc.count(id1);
        let topLevel = true;
        for (let j = i + 1; j < groups.length; j++) {
          const second = groups[j]!;
          const id2 = second.tag?._id || "<no tag>";
          const overlap = colloc.count(id1, id2);
          if (overlap === size) {
            // if the count of puzzles with both tags equals the count of puzzles with the first tag, then first is a subset of second
            if (overlap === colloc.count(id2)) {
              // The overlap also equals the second size, so these groups have the same members.
              if (this.merge) {
                // Discard this group and attach its tag(s) to the second.
                first
                  .allTags()
                  .forEach((tag) => second.additionalTags.add(tag));
                topLevel = false;
                // Don't check for other parents - second handles nesting from here.
                break;
              }
              // if we're not merging, keep identical groups as repeated siblings.
              continue;
            }
            // it's a strict subgroup -> make first a child of second
            topLevel = false;
            second.subgroups.push(first);
            second.rootPuzzles = new Set(
              [...second.rootPuzzles].filter((id) => !first.allPuzzles.has(id)),
            );
            second.subgroups = second.subgroups.filter(
              (sg) => !first.subgroups.includes(sg),
            );
          }
        }
        if (topLevel) {
          // no group was a supergroup of this one -> add it to our return list
          topLevelGroups.push(first);
        }
      });
    } else {
      // nesting is disabled, so just return all the groups.
      topLevelGroups.push(...groups);
    }
    return [topLevelGroups, ungroupedPuzzles];
  }
}

function unwrapInternalGroup(g: InternalPuzzleGroup): PuzzleGroup {
  return {
    puzzles: [...g.rootPuzzles],
    sharedTags: g.allTags(),
    subgroups: g.subgroups.map(unwrapInternalGroup),
  };
}
function puzzleGroupsByRelevance(
  allPuzzles: PuzzleType[],
  allTags: TagType[],
  groupBy = "group",
  nest = true,
  merge = true,
): PuzzleGroup[] {
  const adminTag = allTags.find((t) => t.name === "administrivia");
  const adminID = adminTag?._id;
  const adminPuzzles = new Set<PuzzleType>();
  const otherPuzzles = new Set<PuzzleType>();
  allPuzzles.forEach((puzzle) => {
    if (adminID && puzzle.tags.includes(adminID)) {
      // administrivia gets put in its own group and not mixed in with other groups.
      adminPuzzles.add(puzzle);
    } else {
      otherPuzzles.add(puzzle);
    }
  });

  const grouper = new Grouper(allPuzzles, allTags, nest, merge);
  const [groups, ungroupedPuzzles] = grouper.groupPuzzlesByTag(
    otherPuzzles,
    groupBy,
  );

  const rootGroup = new InternalPuzzleGroup({
    subgroups: groups,
    rootPuzzles: new Set<PuzzleType>(),
  });
  grouper.applyInterestingness(rootGroup);

  // add the admin puzzles, and put the ungrouped puzzles in their own group so it can be sorted properly.
  if (ungroupedPuzzles.size > 0) {
    rootGroup.subgroups.push(
      new InternalPuzzleGroup({
        rootPuzzles: ungroupedPuzzles,
        interestingness: 1,
      }),
    );
  }
  if (adminPuzzles.size > 0) {
    rootGroup.subgroups.push(
      new InternalPuzzleGroup({
        tag: adminTag,
        rootPuzzles: adminPuzzles,
        interestingness: -3,
      }),
    );
  }

  sortGroups([rootGroup]);

  return rootGroup.subgroups.map(unwrapInternalGroup);
}

export {
  type PuzzleGroup,
  puzzleGroupsByRelevance,
  puzzleInterestingness,
  sortPuzzlesByRelevanceWithinPuzzleGroup,
};
