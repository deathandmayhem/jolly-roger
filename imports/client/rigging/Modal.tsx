import {
  FloatingFocusManager,
  FloatingOverlay,
  FloatingPortal,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
} from "@floating-ui/react";
import type { MouseEvent, ReactNode, RefObject } from "react";
import { createContext, use, useId } from "react";
import styled from "styled-components";
import CloseButton from "./CloseButton";
import { fadeIn, raised } from "./styling/mixins";
import { layers, tokens } from "./styling/tokens";

const Backdrop = styled(FloatingOverlay)`
  ${fadeIn}
  z-index: ${layers.modal};
  padding: 32px 8px;
  background-color: rgb(0 0 0 / 50%);
`;

const Dialog = styled.div<{ $large: boolean }>`
  ${raised}
  max-width: ${({ $large }) => ($large ? "800px" : "500px")};
  margin-inline: auto;

  &:focus {
    outline: 0;
  }
`;

const StyledHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 16px;
  border-bottom: 1px solid ${tokens.border};
`;

const StyledTitle = styled.h4`
  min-width: 0;
  margin: 0;
  font-size: 20px;
  line-height: 24px;
  overflow-wrap: break-word;
`;

const Body = styled.div`
  padding: 16px;
`;

const Footer = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid ${tokens.border};
`;

const ModalContext = createContext<{ titleId?: string; onHide?: () => void }>(
  {},
);

const Header = ({
  closeButton = false,
  children,
}: {
  closeButton?: boolean;
  children: ReactNode;
}) => {
  const { onHide } = use(ModalContext);
  return (
    <StyledHeader>
      {children}
      {closeButton && <CloseButton onClick={onHide} />}
    </StyledHeader>
  );
};

const Title = ({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) => {
  const { titleId } = use(ModalContext);
  return (
    <StyledTitle id={titleId} className={className}>
      {children}
    </StyledTitle>
  );
};

export interface ModalProps {
  show?: boolean;
  onHide?: () => void;
  size?: "lg";
  // Set to "static" to not hide when clicking outside of the modal
  backdrop?: "static";
  // What to focus after hiding, instead of whatever was focused before showing
  returnFocus?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

const OpenModal = ({
  onHide,
  size,
  backdrop,
  returnFocus,
  children,
}: ModalProps) => {
  const titleId = useId();
  const { refs, context } = useFloating({
    open: true,
    onOpenChange: (open, event) => {
      // Something inside of the modal, like the menu of a select, might have
      // already used the Escape key to close itself
      if (!open && !event?.defaultPrevented) onHide?.();
    },
  });
  const { getFloatingProps } = useInteractions([
    // The backdrop handles clicks outside, so that we ignore any that are on top
    // of it, or that start inside of the modal
    useDismiss(context, { outsidePress: false }),
    useRole(context),
  ]);

  const onBackdropMouseDown = (e: MouseEvent) => {
    if (e.target === e.currentTarget && backdrop !== "static") {
      onHide?.();
    }
  };

  return (
    <FloatingPortal>
      <Backdrop lockScroll onMouseDown={onBackdropMouseDown}>
        <FloatingFocusManager
          context={context}
          initialFocus={refs.floating}
          returnFocus={returnFocus}
        >
          <Dialog
            ref={refs.setFloating}
            $large={size === "lg"}
            aria-modal="true"
            {...getFloatingProps()}
            aria-labelledby={titleId}
          >
            <ModalContext value={{ titleId, onHide }}>{children}</ModalContext>
          </Dialog>
        </FloatingFocusManager>
      </Backdrop>
    </FloatingPortal>
  );
};

const Modal = ({ show = false, ...props }: ModalProps) =>
  show && <OpenModal {...props} />;

export default Object.assign(Modal, { Header, Title, Body, Footer });
