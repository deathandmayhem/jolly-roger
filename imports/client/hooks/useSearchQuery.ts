import type { LiqeQuery } from "liqe";
import { useMemo, useState } from "react";
import { type ParsedSearchQuery, parseSearchQuery } from "../search";

const emptyQuery: ParsedSearchQuery = { kind: "empty" };

// Parses a search box's contents as a liqe query. While the text doesn't parse
// (usually because the user is mid-typing), this keeps returning the last query
// that did, along with the parse error, so results don't jump around.
//
// `query` is undefined when there's nothing to filter on.
export default function useSearchQuery(searchString: string): {
  query: LiqeQuery | undefined;
  error: string | undefined;
} {
  const parsed = useMemo(() => parseSearchQuery(searchString), [searchString]);
  const [lastGood, setLastGood] = useState<ParsedSearchQuery>(
    parsed.kind === "error" ? emptyQuery : parsed,
  );
  if (parsed.kind !== "error" && parsed !== lastGood) {
    setLastGood(parsed);
  }

  const effective = parsed.kind === "error" ? lastGood : parsed;
  return {
    query: effective.kind === "ok" ? effective.ast : undefined,
    error: parsed.kind === "error" ? parsed.message : undefined,
  };
}
