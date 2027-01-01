import { assert } from "chai";
import { test } from "liqe";
import {
  compileGuessMatcher,
  compilePuzzleMatcher,
  parseSearchQuery,
} from "../../../../imports/client/search";
import type { GuessType } from "../../../../imports/lib/models/Guesses";
import type { PuzzleType } from "../../../../imports/lib/models/Puzzles";
import type { TagType } from "../../../../imports/lib/models/Tags";

const hunt = "hunt_id";
const createdBy = "user";
const now = new Date(1000);

function makeTag(name: string): TagType {
  return {
    _id: `tag_${name}`,
    name,
    hunt,
    deleted: false,
    createdBy,
    createdAt: now,
    updatedAt: now,
  };
}

const tags = [
  "group:outer",
  "group:outer-extra",
  "is:meta",
  "meta-for:outer",
  "needs-eyes",
  "title:sneaky",
].map(makeTag);

function makePuzzle(
  _id: string,
  title: string,
  tagNames: string[],
  answers: string[] = [],
): PuzzleType {
  return {
    _id,
    hunt,
    title,
    tags: tagNames.map((name) => `tag_${name}`),
    answers,
    expectedAnswerCount: 1,
    deleted: false,
    createdBy,
    createdAt: now,
    updatedAt: now,
  };
}

const crossword = makePuzzle("p1", "Cryptic Crossword", ["group:outer"]);
const outerMeta = makePuzzle(
  "p2",
  "The Final Meta",
  ["group:outer", "is:meta", "meta-for:outer"],
  ["ROCKET"],
);
const loose = makePuzzle("p3", "Loose Ends", ["needs-eyes", "title:sneaky"]);
const allPuzzles = [crossword, outerMeta, loose];

function puzzlesMatching(query: string): string[] {
  const parsed = parseSearchQuery(query);
  if (parsed.kind !== "ok") {
    throw new Error(`query ${JSON.stringify(query)} did not parse`);
  }
  return allPuzzles
    .filter(compilePuzzleMatcher(tags, parsed.ast))
    .map((p) => p._id);
}

describe("parseSearchQuery", function () {
  it("treats blank input as empty", function () {
    assert.deepEqual(parseSearchQuery(""), { kind: "empty" });
    assert.deepEqual(parseSearchQuery("   "), { kind: "empty" });
  });

  it("parses valid queries", function () {
    assert.equal(parseSearchQuery("group:foo -answer:*").kind, "ok");
  });

  it("reports bad regexes and values", function () {
    for (const query of ["title:/?/", "size:>three"]) {
      const parsed = parseSearchQuery(query);
      assert.equal(parsed.kind, "error", query);
      if (parsed.kind === "error") {
        assert.include(parsed.message, "Incomplete query", query);
      }
    }
    assert.equal(parseSearchQuery("x:[a TO b]").kind, "error");
  });

  it("reports errors liqe would otherwise only throw while searching", function () {
    for (const [query, expected] of [
      ["answer:/?/", "Invalid regular expression"],
      ["/(/", "Invalid regular expression"],
      ["crossword OR NOT (title:/a**/ x)", "Invalid regular expression"],
      ["confidence:>abc", "Expected a number"],
    ] as const) {
      const parsed = parseSearchQuery(query);
      assert.equal(parsed.kind, "error", query);
      if (parsed.kind === "error") {
        assert.include(parsed.message, expected, query);
      }
    }
  });

  it("accepts valid regexes, wildcards, and comparisons", function () {
    for (const query of [
      "answer:/^ROCK/i",
      "foo* title:ba?",
      "confidence:>=50",
      'title:"x" OR NOT (is:meta crossword)',
    ]) {
      assert.equal(parseSearchQuery(query).kind, "ok", query);
    }
  });

  it("falls back to literal, case-insensitive terms when the query doesn't parse", function () {
    const matches = (query: string, doc: object) => {
      const parsed = parseSearchQuery(query);
      assert.equal(parsed.kind, "ok", query);
      return parsed.kind === "ok" && test(parsed.ast, doc);
    };
    const doc = {
      title: "Say FOO! Loudly",
      answer: ["BAR"],
      tag: ["*", "baz"],
    };
    assert.isTrue(matches("foo! bar * baz", doc));
    assert.isTrue(matches("  FOO!\tbar   *  baz ", doc));
    // Every term must match, and `*` is a literal asterisk, not a wildcard.
    assert.isFalse(matches("foo! bar * baz", { title: "foo bar baz" }));
    // Regex metacharacters and backslashes match literally.
    assert.isTrue(matches("(a+b", { answer: ["(A+B)"] }));
    assert.isFalse(matches("(a+b", { answer: ["aab"] }));
    assert.isTrue(matches("c:\\path/", { tag: ["C:\\path/to"] }));
  });
});

describe("compilePuzzleMatcher", function () {
  it("matches bare terms against title, answers, and tags", function () {
    assert.deepEqual(puzzlesMatching("cross"), ["p1"]);
    assert.deepEqual(puzzlesMatching("rocket"), ["p2"]);
    assert.deepEqual(puzzlesMatching("eyes"), ["p3"]);
  });

  it("requires every term to match", function () {
    assert.deepEqual(puzzlesMatching("final rocket"), ["p2"]);
    assert.deepEqual(puzzlesMatching("crossword rocket"), []);
  });

  it("exposes prefixed tags as fields", function () {
    assert.deepEqual(puzzlesMatching("group:outer"), ["p1", "p2"]);
    assert.deepEqual(puzzlesMatching("is:meta"), ["p2"]);
    assert.deepEqual(puzzlesMatching("meta-for:outer"), ["p2"]);
    assert.deepEqual(puzzlesMatching('tag:"needs-eyes"'), ["p3"]);
    assert.deepEqual(puzzlesMatching('tag:"group:outer"'), ["p1", "p2"]);
  });

  it("does not let tag prefixes shadow core fields", function () {
    // `title:sneaky` is a tag, not the puzzle's title.
    assert.deepEqual(puzzlesMatching("title:sneaky"), []);
    assert.deepEqual(puzzlesMatching('tag:"title:sneaky"'), ["p3"]);
  });

  it("supports boolean operators and negation", function () {
    assert.deepEqual(puzzlesMatching("is:meta OR tag:eyes"), ["p2", "p3"]);
    assert.deepEqual(puzzlesMatching("group:outer -is:meta"), ["p1"]);
    assert.deepEqual(puzzlesMatching("group:outer NOT is:meta"), ["p1"]);
  });

  it("matches quoted phrases", function () {
    assert.deepEqual(puzzlesMatching('title:"Final Meta"'), ["p2"]);
  });

  it("filters on answers and solvedness", function () {
    assert.deepEqual(puzzlesMatching("answer:*"), ["p2"]);
    assert.deepEqual(puzzlesMatching("-answer:*"), ["p1", "p3"]);
    assert.deepEqual(puzzlesMatching("solved:true"), ["p2"]);
    assert.deepEqual(puzzlesMatching("solved:false"), ["p1", "p3"]);
  });

  it("ignores tags that haven't loaded", function () {
    const parsed = parseSearchQuery("needs");
    assert.equal(parsed.kind, "ok");
    if (parsed.kind !== "ok") return;
    assert.isFalse(compilePuzzleMatcher([], parsed.ast)(loose));
  });
});

describe("compileGuessMatcher", function () {
  function makeGuess(
    _id: string,
    puzzle: PuzzleType,
    guess: string,
    state: GuessType["state"],
    submitter: string,
    confidence?: number,
  ): GuessType {
    return {
      _id,
      hunt,
      puzzle: puzzle._id,
      guess,
      state,
      confidence,
      deleted: false,
      createdBy: submitter,
      createdAt: now,
      updatedAt: now,
    };
  }

  const puzzles = new Map(allPuzzles.map((p) => [p._id, p]));
  const displayNames = new Map([
    ["alice", "Alice Aardvark"],
    ["bob", "Bob Bobcat"],
  ]);
  const guesses = [
    makeGuess("g1", outerMeta, "ROCKET", "correct", "alice", 90),
    makeGuess("g2", crossword, "ANAGRAM", "pending", "bob", 40),
    makeGuess("g3", crossword, "CIPHER", "pending", "alice"),
  ];

  function guessesMatching(query: string): string[] {
    const parsed = parseSearchQuery(query);
    if (parsed.kind !== "ok") {
      throw new Error(`query ${JSON.stringify(query)} did not parse`);
    }
    return guesses
      .filter(compileGuessMatcher(puzzles, displayNames, parsed.ast))
      .map((g) => g._id);
  }

  it("matches bare terms against guess, puzzle title, and submitter", function () {
    assert.deepEqual(guessesMatching("rocket"), ["g1"]);
    assert.deepEqual(guessesMatching("crossword"), ["g2", "g3"]);
    assert.deepEqual(guessesMatching("bobcat"), ["g2"]);
  });

  it("filters on fields", function () {
    assert.deepEqual(guessesMatching("state:pending"), ["g2", "g3"]);
    assert.deepEqual(guessesMatching("submitter:alice"), ["g1", "g3"]);
    assert.deepEqual(guessesMatching("puzzle:final"), ["g1"]);
    assert.deepEqual(guessesMatching("guess:cipher"), ["g3"]);
  });

  it("compares numeric fields, skipping guesses without them", function () {
    assert.deepEqual(guessesMatching("confidence:>50"), ["g1"]);
    assert.deepEqual(guessesMatching("confidence:<=50"), ["g2"]);
  });
});
