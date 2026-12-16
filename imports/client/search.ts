import {
  type LiqeQuery,
  type ParserAst,
  parse,
  type TagToken,
  test,
} from "liqe";
import type { GuessType } from "../lib/models/Guesses";
import type { PuzzleType } from "../lib/models/Puzzles";
import type { TagType } from "../lib/models/Tags";
import { computeSolvedness } from "../lib/solvedness";

// Search boxes accept liqe (Lucene-like) queries, e.g. `group:foo -answer:*`,
// `title:"the end" OR is:meta`, or `confidence:>50 state:pending`. Each matcher
// below turns a record into a plain "search document" whose keys are the
// fields a query can name; unqualified terms match against every field.

type ParsedSearchQuery =
  | { kind: "empty" }
  | { kind: "ok"; ast: LiqeQuery }
  | { kind: "error"; message: string };

// A document in which the term's field holds an empty string, so that testing
// the term against it reaches the term's value test.
function probeDocumentFor(tag: TagToken): Record<string, unknown> {
  if (tag.field.type === "ImplicitField") {
    return { probe: "" };
  }
  const path = tag.field.path ?? [tag.field.name];
  return path.reduceRight<unknown>(
    (inner, key) => ({ [key]: inner }),
    "",
  ) as Record<string, unknown>;
}

// liqe only compiles regexes (`answer:/x/`) and type-checks comparisons
// (`confidence:>x`) when a term is first tested against a document, so a query
// that parses can still throw mid-search. Test every term once against a probe
// document so those errors surface here instead.
function validateTerms(ast: ParserAst) {
  switch (ast.type) {
    case "Tag":
      test(ast, probeDocumentFor(ast));
      break;
    case "LogicalExpression":
      validateTerms(ast.left);
      validateTerms(ast.right);
      break;
    case "UnaryOperator":
      validateTerms(ast.operand);
      break;
    case "ParenthesizedExpression":
      validateTerms(ast.expression);
      break;
    case "EmptyExpression":
      break;
    default:
      ast satisfies never;
  }
}

function parseSearchQuery(query: string): ParsedSearchQuery {
  if (query.trim() === "") {
    return { kind: "empty" };
  }
  try {
    const ast = parse(query);
    validateTerms(ast);
    return { kind: "ok", ast };
  } catch (error) {
    // liqe throws its own SyntaxError for malformed input, a plain Error ("Found
    // no parsings.") for input that ends early, and TypeError for bad range
    // bounds or non-numeric comparisons. Invalid regexes throw the built-in
    // SyntaxError.
    const message = error instanceof Error ? error.message : String(error);
    return {
      kind: "error",
      message:
        message === "Found no parsings."
          ? "Incomplete query (check for an unclosed quote, parenthesis, or trailing operator)"
          : message,
    };
  }
}

const corePuzzleFields = new Set(["title", "answer", "tag", "solved"]);

type PuzzleSearchDocument = Record<string, string | string[] | boolean>;

function puzzleSearchDocument(
  puzzle: PuzzleType,
  tagsById: Map<string, TagType>,
): PuzzleSearchDocument {
  const tagNames = puzzle.tags.flatMap((tagId) => {
    const tag = tagsById.get(tagId);
    return tag ? [tag.name] : [];
  });
  const doc: PuzzleSearchDocument = {
    title: puzzle.title,
    answer: puzzle.answers,
    tag: tagNames,
    solved: computeSolvedness(puzzle) === "solved",
  };
  // A tag shaped like `prefix:value` is also exposed as a field, so that a
  // query like `group:foo` or `is:meta` reads naturally. Prefixes never shadow
  // the core fields above.
  for (const name of tagNames) {
    const separator = name.indexOf(":");
    if (separator <= 0) continue;
    const prefix = name.slice(0, separator);
    if (corePuzzleFields.has(prefix)) continue;
    const values = (doc[prefix] ??= []) as string[];
    values.push(name.slice(separator + 1));
  }
  return doc;
}

// Given a set of tags and a parsed query, produces a function that will
// evaluate whether a puzzle should be included for the given search filter.
function compilePuzzleMatcher(
  allTags: TagType[],
  query: LiqeQuery,
): (p: PuzzleType) => boolean {
  const tagsById = new Map(allTags.map((tag) => [tag._id, tag]));
  return (puzzle) => test(query, puzzleSearchDocument(puzzle, tagsById));
}

function guessSearchDocument(
  guess: GuessType,
  puzzle: PuzzleType,
  submitter: string,
) {
  return {
    guess: guess.guess,
    puzzle: puzzle.title,
    submitter,
    state: guess.state,
    ...(guess.direction !== undefined && { direction: guess.direction }),
    ...(guess.confidence !== undefined && { confidence: guess.confidence }),
  };
}

// Given a parsed query, returns a function that reports whether a guess
// matches it. Callers only pass guesses whose puzzle is present in `puzzles`.
function compileGuessMatcher(
  puzzles: Map<string, PuzzleType>,
  displayNames: Map<string, string>,
  query: LiqeQuery,
): (g: GuessType) => boolean {
  return (guess) =>
    test(
      query,
      guessSearchDocument(
        guess,
        puzzles.get(guess.puzzle)!,
        displayNames.get(guess.createdBy) ?? "",
      ),
    );
}

export {
  compileGuessMatcher,
  compilePuzzleMatcher,
  type ParsedSearchQuery,
  parseSearchQuery,
};
