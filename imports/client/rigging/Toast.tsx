import type { CSSProperties, ReactNode } from "react";
import { createContext, use } from "react";
import styled from "styled-components";
import CloseButton from "./CloseButton";
import { raised } from "./styling/mixins";
import { tokens } from "./styling/tokens";

export const ToastWidth = "380px";

const StyledToast = styled.div`
  ${raised}
  width: ${ToastWidth};
  max-width: 100%;
  font-size: 14px;
  pointer-events: auto;
`;

const StyledHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid ${tokens.border};
  color: ${tokens.mutedText};

  > strong {
    margin-right: auto;
  }
`;

const Body = styled.div`
  padding: 12px;
  overflow-wrap: break-word;
`;

const CloseContext = createContext<(() => void) | undefined>(undefined);

const Header = ({
  closeButton = true,
  children,
}: {
  closeButton?: boolean;
  children: ReactNode;
}) => {
  const onClose = use(CloseContext);
  return (
    <StyledHeader>
      {children}
      {closeButton && <CloseButton onClick={onClose} />}
    </StyledHeader>
  );
};

const Toast = ({
  onClose,
  className,
  style,
  children,
}: {
  onClose?: () => void;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) => (
  <CloseContext value={onClose}>
    <StyledToast
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
      className={className}
      style={style}
    >
      {children}
    </StyledToast>
  </CloseContext>
);

export default Object.assign(Toast, { Header, Body });
