import { useState } from "react";
import { useHuntPuzzleListCollapseGroups } from "./persisted-state";

export interface PuzzleListCollapse {
  isCollapsed: (key: string) => boolean;
  toggle: (key: string) => void;
  expandAll: () => void;
}

export default function usePuzzleListCollapse(
  huntId: string,
  searching: boolean,
): PuzzleListCollapse {
  const [savedCollapsed, setSavedCollapsed] =
    useHuntPuzzleListCollapseGroups(huntId);
  const [searchCollapsed, setSearchCollapsed] = useState<
    Record<string, boolean>
  >({});

  const [prevSearching, setPrevSearching] = useState(searching);
  if (searching !== prevSearching) {
    setPrevSearching(searching);
    setSearchCollapsed({});
  }

  const record = searching ? searchCollapsed : savedCollapsed;
  const setRecord = searching ? setSearchCollapsed : setSavedCollapsed;

  return {
    isCollapsed: (key) => record[key] ?? false,
    toggle: (key) => {
      setRecord((prev) => ({ ...prev, [key]: !(prev[key] ?? false) }));
    },
    expandAll: () => {
      setRecord({});
    },
  };
}
