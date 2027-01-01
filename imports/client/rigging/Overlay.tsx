import type { Placement } from "@floating-ui/react";
import { FloatingPortal } from "@floating-ui/react";
import type { ReactNode } from "react";
import { useMemo } from "react";
import { OverlayContext, useOverlay } from "./styling/useOverlay";

const getFloatingProps = (props = {}) => ({ ...props });

// Points a Popover at an element that doesn't otherwise control it
const Overlay = ({
  show,
  target,
  placement,
  children,
}: {
  show: boolean;
  target: Element | null;
  placement?: Placement;
  children: ReactNode;
}) => {
  const open = show && target !== null;
  const { refs, floatingStyles, context, arrowRef } = useOverlay({
    open,
    placement,
    target,
  });
  const overlayContext = useMemo(
    () => ({ refs, floatingStyles, context, arrowRef, getFloatingProps }),
    [refs, floatingStyles, context, arrowRef],
  );
  return (
    open && (
      <FloatingPortal>
        <OverlayContext value={overlayContext}>{children}</OverlayContext>
      </FloatingPortal>
    )
  );
};

export default Overlay;
