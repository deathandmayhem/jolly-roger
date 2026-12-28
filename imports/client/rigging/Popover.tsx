import { FloatingArrow } from "@floating-ui/react";
import type { ReactNode } from "react";
import { use } from "react";
import styled from "styled-components";
import { fadeIn, raised } from "./styling/mixins";
import { layers, tokens } from "./styling/tokens";
import { OverlayContext } from "./styling/useOverlay";

const StyledPopover = styled.div`
  ${raised}
  ${fadeIn}
  z-index: ${layers.popover};
  display: flex;
  flex-direction: column;
  width: max-content;
  max-width: min(400px, var(--available-width));
  max-height: var(--available-height);
  font-size: 14px;
`;

const Arrow = styled(FloatingArrow)`
  fill: ${tokens.surface};
`;

const Header = styled.div`
  padding: 8px 16px;
  border-bottom: 1px solid ${tokens.border};
  font-size: 16px;
`;

const Body = styled.div`
  padding: 16px;
  overflow: auto;
`;

const Popover = ({
  className,
  children,
  "aria-label": ariaLabel,
}: {
  className?: string;
  "aria-label"?: string;
  children: ReactNode;
}) => {
  const overlay = use(OverlayContext);
  if (!overlay) {
    throw new Error("Popover must be in an OverlayTrigger or Overlay");
  }
  const { refs, floatingStyles, context, arrowRef, getFloatingProps } = overlay;
  return (
    <StyledPopover
      ref={refs.setFloating}
      style={floatingStyles}
      className={className}
      aria-label={ariaLabel}
      {...getFloatingProps()}
    >
      {children}
      <Arrow
        ref={arrowRef}
        context={context}
        width={16}
        height={8}
        stroke={tokens.border}
        strokeWidth={1}
      />
    </StyledPopover>
  );
};

export default Object.assign(Popover, { Header, Body });
