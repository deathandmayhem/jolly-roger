import type { ReactNode } from "react";
import styled from "styled-components";
import CloseButton from "./CloseButton";
import { type Color, radius, tokens, variants } from "./styling/tokens";

// Including the border, the height is a multiple of 8px
const StyledAlert = styled.div<{ $color: Color }>`
  display: flex;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 16px;
  padding: 15px;
  border: 1px solid;
  border-radius: ${radius.md};
  ${({ $color }) => {
    const { base, accent } = variants[$color];
    return `
      color: color-mix(in srgb, ${accent}, ${tokens.text} 50%);
      background-color: color-mix(in srgb, ${base} 20%, ${tokens.body});
      border-color: color-mix(in srgb, ${base} 40%, ${tokens.body});
    `;
  }}
`;

const Content = styled.div`
  flex: 1 1 auto;
  min-width: 0;

  > :last-child {
    margin-bottom: 0;
  }
`;

const Alert = ({
  variant = "primary",
  dismissible = false,
  onClose,
  className,
  children,
}: {
  variant?: Color;
  dismissible?: boolean;
  onClose?: () => void;
  className?: string;
  children: ReactNode;
}) => (
  <StyledAlert $color={variant} role="alert" className={className}>
    <Content>{children}</Content>
    {dismissible && <CloseButton onClick={onClose} />}
  </StyledAlert>
);

export default Alert;
