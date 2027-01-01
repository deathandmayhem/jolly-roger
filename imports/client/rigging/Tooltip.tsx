import { FloatingArrow } from "@floating-ui/react";
import type { ReactNode } from "react";
import { use } from "react";
import styled from "styled-components";
import { fadeIn } from "./styling/mixins";
import { layers, radius, tokens } from "./styling/tokens";
import { OverlayContext } from "./styling/useOverlay";

const StyledTooltip = styled.div`
  ${fadeIn}
  z-index: ${layers.tooltip};
  width: max-content;
  max-width: min(300px, var(--available-width));
  padding: 4px 8px;
  border-radius: ${radius.md};
  font-size: 14px;
  line-height: 20px;
  text-align: center;
  overflow-wrap: break-word;
  color: ${tokens.tooltipText};
  background-color: ${tokens.tooltip};
  pointer-events: none;
`;

const Arrow = styled(FloatingArrow)`
  fill: ${tokens.tooltip};
`;

// A short label or explanation. Since it goes away when the mouse leaves its
// target, use a Popover for anything interactive.
const Tooltip = ({
  id,
  className,
  children,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
}) => {
  const overlay = use(OverlayContext);
  if (!overlay) {
    throw new Error("Tooltip must be the overlay of an OverlayTrigger");
  }
  const { refs, floatingStyles, context, arrowRef, getFloatingProps } = overlay;
  return (
    <StyledTooltip
      ref={refs.setFloating}
      style={floatingStyles}
      className={className}
      {...getFloatingProps()}
      {...(id === undefined ? undefined : { id })}
    >
      {children}
      <Arrow ref={arrowRef} context={context} width={12} height={6} />
    </StyledTooltip>
  );
};

export default Tooltip;
