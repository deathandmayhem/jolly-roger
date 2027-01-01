import { useTranslation } from "react-i18next";
import styled from "styled-components";
import type { PuzzleListViewSettingsProps } from "./PuzzleListViewSettings";
import PuzzleListViewSettings from "./PuzzleListViewSettings";
import SearchInput from "./SearchInput";

const Controls = styled.div`
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
`;

const PuzzleListControls = ({
  searchString,
  onSearchStringChange,
  ...viewSettings
}: {
  searchString: string;
  onSearchStringChange: (value: string) => void;
} & PuzzleListViewSettingsProps) => {
  const { t } = useTranslation();

  return (
    <Controls>
      <SearchInput
        aria-label={t("common.search", "Search")}
        placeholder={t(
          "puzzleList.filterByPlaceholder",
          "Filter by title, answer, or tag",
        )}
        captureFind
        value={searchString}
        onChange={onSearchStringChange}
      />
      <PuzzleListViewSettings {...viewSettings} />
    </Controls>
  );
};

export default PuzzleListControls;
