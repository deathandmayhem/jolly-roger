import { useTracker } from "meteor/react-meteor-data";
import React, {
  Suspense,
  useCallback,
  useId,
  useImperativeHandle,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import styled, { useTheme } from "styled-components";
import Documents from "../../lib/models/Documents";
import Peers from "../../lib/models/mediasoup/Peers";
import type { PuzzleType } from "../../lib/models/Puzzles";
import Puzzles from "../../lib/models/Puzzles";
import documentsForPuzzleDeleteModal from "../../lib/publications/documentsForPuzzleDeleteModal";
import mediasoupMetadata from "../../lib/publications/mediasoupMetadata";
import puzzlesForHunt from "../../lib/publications/puzzlesForHunt";
import subscribersFetch from "../../lib/publications/subscribersFetch";
import destroyPuzzle from "../../methods/destroyPuzzle";
import useSubscribeDisplayNames from "../hooks/useSubscribeDisplayNames";
import useTypedSubscribe from "../hooks/useTypedSubscribe";
import indexedDisplayNames from "../indexedDisplayNames";
import Button from "../rigging/Button";
import FormCheck from "../rigging/FormCheck";
import Modal from "../rigging/Modal";
import Stack from "../rigging/Stack";
import { Subscribers } from "../subscribers";
import Loading from "./Loading";

// Casting away the React.lazy because otherwise we lose access to the generic parameter
const Select = React.lazy(
  () => import("react-select"),
) as typeof import("react-select").default;

const Replacement = styled(Stack)`
  margin-bottom: 16px;
`;

export type PuzzleDeleteModalHandle = {
  show: () => void;
};

interface PuzzleSelectOption {
  label: string;
  value: string;
}

const PuzzleDeleteModal = ({
  puzzle,
  returnFocus,
  ref,
}: {
  puzzle: PuzzleType;
  // The button that led here
  returnFocus: React.RefObject<HTMLElement | null>;
  ref: React.Ref<PuzzleDeleteModalHandle>;
}) => {
  const [visible, setVisible] = useState(true);
  const show = useCallback(() => setVisible(true), []);
  const hide = useCallback(() => setVisible(false), []);
  useImperativeHandle(ref, () => ({ show }), [show]);

  const subscriberTopic = `puzzle:${puzzle._id}`;
  const documentsLoading = useTypedSubscribe(documentsForPuzzleDeleteModal, {
    huntId: puzzle.hunt,
  });
  const puzzlesLoading = useTypedSubscribe(puzzlesForHunt, {
    huntId: puzzle.hunt,
  });
  const viewersLoading = useTypedSubscribe(subscribersFetch, {
    puzzleId: puzzle._id,
  });
  const callersLoading = useTypedSubscribe(mediasoupMetadata, {
    callId: puzzle._id,
  });
  const displayNamesLoading = useSubscribeDisplayNames(puzzle.hunt);
  const loading =
    puzzlesLoading() ||
    viewersLoading() ||
    callersLoading() ||
    documentsLoading() ||
    displayNamesLoading();

  const puzzles = useTracker(
    () =>
      loading
        ? []
        : Puzzles.find({
            hunt: puzzle.hunt,
            _id: { $ne: puzzle._id },
          }).fetch(),
    [loading, puzzle.hunt, puzzle._id],
  );
  const viewers = useTracker(
    () => (loading ? [] : Subscribers.find({ name: subscriberTopic }).fetch()),
    [loading, subscriberTopic],
  );
  const callers = useTracker(
    () =>
      loading
        ? []
        : Peers.find({ hunt: puzzle.hunt, call: puzzle._id }).fetch(),
    [loading, puzzle.hunt, puzzle._id],
  );
  const documents = useTracker(
    () => (loading ? [] : Documents.find({ hunt: puzzle.hunt }).fetch()),
    [loading, puzzle.hunt],
  );
  const displayNames = indexedDisplayNames();
  const uniqueViewers = [
    ...new Set([
      ...viewers.map(({ user }) => user),
      ...callers.map(({ createdBy }) => createdBy),
    ]),
  ].map((u) => {
    return { id: u, name: displayNames.get(u) ?? "Unknown viewer" };
  });

  const thisPuzzleHasSheets = documents.some(
    (d) => d.puzzle === puzzle._id && d.value.type === "spreadsheet",
  );

  const [replacementId, setReplacementId] = useState<PuzzleSelectOption | null>(
    null,
  );
  const [replacementHasSheets, setReplacementHasSheets] = useState(false);

  const setReplacementIdCallback = useCallback(
    (v: PuzzleSelectOption | null) => {
      if (thisPuzzleHasSheets) {
        setReplacementHasSheets(
          v != null &&
            documents.some(
              (d) => d.puzzle === v?.value && d.value.type === "spreadsheet",
            ),
        );
      }
      return setReplacementId(v);
    },
    [thisPuzzleHasSheets, documents],
  );

  const [copySheetsToReplacement, setCopySheetsToReplacement] = useState(true);
  const onCopySheetsToReplacementChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setCopySheetsToReplacement(event.currentTarget.checked);
    },
    [],
  );

  const replacementOptions: PuzzleSelectOption[] = puzzles.map((p) => ({
    label: p.title,
    value: p._id,
  }));

  const deletePuzzle = useCallback(() => {
    destroyPuzzle.call({
      puzzleId: puzzle._id,
      replacedBy: replacementId?.value,
      copySheetsToReplacement:
        thisPuzzleHasSheets && replacementHasSheets && copySheetsToReplacement,
    });
    // Hide immediately before the component gets unmounted
    hide();
  }, [
    puzzle._id,
    replacementId?.value,
    hide,
    thisPuzzleHasSheets,
    replacementHasSheets,
    copySheetsToReplacement,
  ]);

  const idPrefix = useId();

  const { t } = useTranslation();
  const { reactSelectTheme } = useTheme();

  const modal = (
    <Modal show={visible} onHide={hide} returnFocus={returnFocus}>
      <Modal.Header closeButton>
        <Modal.Title>
          {t("puzzle.delete.modalTitle", "Delete “{{title}}”?", {
            title: puzzle.title,
            // React does this for us
            interpolation: { escapeValue: false },
          })}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Suspense
          fallback={
            <div>
              <Loading inline />
            </div>
          }
        >
          <p>
            {t(
              "puzzle.delete.areYouSure",
              `Are you sure you want to delete this puzzle? Anyone actively
                working on this puzzle will lose the ability to make further
                edits or chat comments.`,
            )}
          </p>
          <p>
            {t(
              "puzzle.delete.specifyReplacement",
              `You can optionally specify a replacement to be used instead of
                this puzzle and copy the sheets over (if applicable)`,
            )}
          </p>
          <Replacement>
            <Select
              isClearable
              options={replacementOptions}
              value={replacementId}
              onChange={setReplacementIdCallback}
              theme={reactSelectTheme}
            />
            {replacementId && thisPuzzleHasSheets && replacementHasSheets && (
              <FormCheck
                id={`${idPrefix}-copy-sheets-to-replacement`}
                label={t(
                  "puzzle.delete.copyTheSheets",
                  "Copy the sheets to the replacement puzzle",
                  { title: puzzle.title },
                )}
                defaultChecked
                onChange={onCopySheetsToReplacementChange}
              />
            )}
          </Replacement>
          <p>
            {t("puzzle.delete.currentlyViewedBy", {
              count: uniqueViewers.length,
            })}
            {uniqueViewers.length > 0 && ":"}
          </p>
          <ul>
            {uniqueViewers.map(({ id, name }) => (
              <li key={id}>{name}</li>
            ))}
          </ul>
        </Suspense>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={hide}>
          {t("common.cancel", "Cancel")}
        </Button>
        <Button variant="danger" onClick={deletePuzzle}>
          {t("puzzle.delete.delete", "Delete")}
        </Button>
      </Modal.Footer>
    </Modal>
  );

  return createPortal(modal, document.body);
};

export default PuzzleDeleteModal;
