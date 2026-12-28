import React, {
  Suspense,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import { useTranslation } from "react-i18next";
import type { PuzzleType } from "../../lib/models/Puzzles";
import type { TagType } from "../../lib/models/Tags";
import Button from "../rigging/Button";
import Loading from "./Loading";
import type { ModalFormHandle } from "./ModalForm";
import ModalForm from "./ModalForm";
import type {
  PuzzleModalFormSubmitPayload,
  UsePuzzleFormDefaults,
} from "./PuzzleFormHelpers";
import { usePuzzleForm } from "./PuzzleFormHelpers";

export type { PuzzleModalFormSubmitPayload };

export type PuzzleModalFormHandle = {
  reset: () => void;
  // Given defaults, starts the form over from them
  show: (defaults?: UsePuzzleFormDefaults) => void;
};

export interface PuzzleModalFormProps {
  huntId: string;
  puzzle?: PuzzleType;
  // All known tags for this hunt
  tags: TagType[];
  onSubmit: (
    payload: PuzzleModalFormSubmitPayload,
    callback: (error?: Error) => void,
  ) => void;
  showOnMount?: boolean;
  // Asks for confirmation. Without this, there's no button to delete the puzzle.
  onDelete?: () => void;
  ref?: React.Ref<PuzzleModalFormHandle>;
}

const PuzzleModalForm = ({
  huntId,
  puzzle,
  tags,
  onSubmit,
  onDelete,
  showOnMount,
  ref,
}: PuzzleModalFormProps) => {
  const formRef = useRef<ModalFormHandle>(null);
  const { title, fields, submit, reset, disabled } = usePuzzleForm({
    huntId,
    tags,
    onSubmit,
    puzzle,
  });

  const show = useCallback(
    (defaults?: UsePuzzleFormDefaults) => {
      if (defaults) {
        reset(defaults);
      }
      formRef.current?.show();
    },
    [reset],
  );

  useImperativeHandle(ref, () => ({
    show,
    reset,
  }));

  // Open via formRef rather than show, which changes whenever the hunt's tags
  // do and would reopen the form each time
  useEffect(() => {
    if (showOnMount) {
      formRef.current?.show();
    }
  }, [showOnMount]);

  const { t } = useTranslation();
  const deleteButton = onDelete && (
    <Button
      variant="outline-danger"
      onClick={() => {
        formRef.current?.hide();
        onDelete();
      }}
    >
      {`${t("puzzle.delete.deletePuzzle", "Delete puzzle")}...`}
    </Button>
  );

  return (
    <Suspense
      fallback={
        <div>
          <Loading />
        </div>
      }
    >
      <ModalForm
        ref={formRef}
        title={title}
        onSubmit={submit}
        submitDisabled={disabled}
        secondaryAction={deleteButton}
      >
        {fields}
      </ModalForm>
    </Suspense>
  );
};

export default PuzzleModalForm;
