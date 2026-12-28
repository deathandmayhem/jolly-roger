import type React from "react";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import Button, { type ButtonVariant } from "../rigging/Button";
import type { ModalProps } from "../rigging/Modal";
import Modal from "../rigging/Modal";

const StyledModalTitle = styled(Modal.Title)`
  overflow: hidden;
  overflow-wrap: break-word;
  hyphens: auto;
`;

const SecondaryAction = styled.div`
  margin-right: auto;
`;

export type ModalFormHandle = {
  show: () => void;
  hide: () => void;
};

const ModalForm = (props: {
  title: string;
  size?: ModalProps["size"];
  submitLabel?: string;
  submitStyle?: ButtonVariant;
  submitDisabled?: boolean;
  closeDisabled?: boolean;
  // Shown at the other end of the footer from the usual buttons
  secondaryAction?: React.ReactNode;
  onSubmit: (callback: () => void) => void;
  children: React.ReactNode;
  ref: React.Ref<ModalFormHandle>;
}) => {
  const [isShown, setIsShown] = useState(false);
  const dontTryToHide = useRef(false);

  const show = useCallback(() => {
    setIsShown(true);
  }, []);

  const hide = useCallback(() => {
    setIsShown(false);
  }, []);

  useImperativeHandle(props.ref, () => ({
    show,
    hide,
  }));

  useEffect(() => {
    dontTryToHide.current = false;
    return () => {
      dontTryToHide.current = true;
    };
  }, []);

  const { onSubmit } = props;
  const submit = useCallback(
    (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      onSubmit(() => {
        // For delete forms, it's possible that the component gets
        // deleted and unmounted before the callback gets called.
        if (!dontTryToHide.current) {
          hide();
        }
      });
    },
    [onSubmit, hide],
  );

  const { t } = useTranslation();

  const submitLabel = props.submitLabel ?? t("common.save", "Save");
  const submitStyle = props.submitStyle ?? "primary";

  const modal = (
    <Modal show={isShown} onHide={hide} size={props.size}>
      <form onSubmit={submit}>
        <Modal.Header closeButton>
          <StyledModalTitle>{props.title}</StyledModalTitle>
        </Modal.Header>
        <Modal.Body>{props.children}</Modal.Body>
        <Modal.Footer>
          {props.secondaryAction && (
            <SecondaryAction>{props.secondaryAction}</SecondaryAction>
          )}
          <Button
            variant="light"
            onClick={hide}
            disabled={props.closeDisabled ?? props.submitDisabled}
          >
            {t("common.close", "Close")}
          </Button>
          <Button
            variant={submitStyle}
            type="submit"
            disabled={props.submitDisabled}
          >
            {submitLabel}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );

  return createPortal(modal, document.body);
};

export default ModalForm;
