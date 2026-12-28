import { faStar as faStarRegular } from "@fortawesome/free-regular-svg-icons/faStar";
import { faStar as faStarSolid } from "@fortawesome/free-solid-svg-icons/faStar";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import bookmarkPuzzle from "../../methods/bookmarkPuzzle";
import Button, { type ButtonProps } from "../rigging/Button";

interface BookmarkButtonProps extends ButtonProps {
  puzzleId: string;
  bookmarked: boolean;
}

const BookmarkButton = ({
  puzzleId,
  bookmarked,
  ...props
}: BookmarkButtonProps) => {
  const { t } = useTranslation();
  const bookmarkText = bookmarked
    ? t("puzzle.unbookmark", "Unbookmark puzzle")
    : t("puzzle.bookmark", "Bookmark puzzle");

  const [animateBookmark, setAnimateBookmark] = useState(false);
  const onAnimationEnd = useCallback(() => {
    setAnimateBookmark(false);
  }, []);
  const toggleBookmark = useCallback(() => {
    void (async () => {
      await bookmarkPuzzle.callPromise({ puzzleId, bookmark: !bookmarked });
      setAnimateBookmark(true);
    })();
  }, [puzzleId, bookmarked]);

  return (
    <Button onClick={toggleBookmark} title={bookmarkText} {...props}>
      <FontAwesomeIcon
        icon={bookmarked ? faStarSolid : faStarRegular}
        beat={animateBookmark}
        onAnimationEnd={onAnimationEnd}
        style={{
          "--fa-animation-iteration-count": "1",
          "--fa-animation-duration": "0.2s",
        }}
      />
    </Button>
  );
};

export default BookmarkButton;
