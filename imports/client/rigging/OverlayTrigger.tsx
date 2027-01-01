import type { Placement } from "@floating-ui/react";
import {
  FloatingFocusManager,
  FloatingPortal,
  safePolygon,
  useClick,
  useDismiss,
  useFocus,
  useHover,
  useInteractions,
  useMergeRefs,
  useRole,
} from "@floating-ui/react";
import type { ReactElement, ReactNode, Ref } from "react";
import { cloneElement, useMemo, useState } from "react";
import type { OverlayPosition } from "./styling/useOverlay";
import { OverlayContext, useOverlay } from "./styling/useOverlay";

type Trigger = "hover" | "focus" | "click";

export interface OverlayTriggerProps extends OverlayPosition {
  // A Tooltip or Popover
  overlay: ReactNode;
  // Must pass its ref and event handlers through to an element
  children: ReactElement<Record<string, unknown> & { ref?: Ref<Element> }>;
  placement?: Placement;
  trigger?: Trigger[];
  // To control whether the overlay is showing, provide both of these
  show?: boolean;
  onToggle?: (show: boolean) => void;
}

const defaultTrigger: Trigger[] = ["hover", "focus"];

const OverlayTrigger = ({
  overlay,
  children,
  placement,
  boundary,
  trigger = defaultTrigger,
  show,
  onToggle,
}: OverlayTriggerProps) => {
  const [uncontrolledShow, setUncontrolledShow] = useState(false);
  const open = show ?? uncontrolledShow;
  const { refs, floatingStyles, context, arrowRef } = useOverlay({
    open,
    onOpenChange: onToggle ?? setUncontrolledShow,
    placement,
    boundary,
  });

  // An overlay that you can click to open might have something to interact with,
  // so let the mouse get to it. Tooltips should get out of the way instead.
  const interactive = trigger.includes("click");
  const { getReferenceProps, getFloatingProps } = useInteractions([
    useHover(context, {
      enabled: trigger.includes("hover"),
      move: false,
      // Block pointer events so that we still see the mouse leave if it goes
      // over an iframe, like a puzzle's spreadsheet
      handleClose: interactive
        ? safePolygon({ blockPointerEvents: true })
        : null,
    }),
    useFocus(context, { enabled: trigger.includes("focus") }),
    useClick(context, { enabled: interactive }),
    useDismiss(context),
    useRole(context, { role: interactive ? "dialog" : "tooltip" }),
  ]);

  const ref = useMergeRefs([refs.setReference, children.props.ref]);
  const overlayContext = useMemo(
    () => ({ refs, floatingStyles, context, arrowRef, getFloatingProps }),
    [refs, floatingStyles, context, arrowRef, getFloatingProps],
  );

  const content = (
    <OverlayContext value={overlayContext}>{overlay}</OverlayContext>
  );

  return (
    <>
      {cloneElement(children, getReferenceProps({ ...children.props, ref }))}
      {open && (
        <FloatingPortal>
          {/* Don't steal focus just because the mouse passed by */}
          {interactive && !trigger.includes("hover") ? (
            <FloatingFocusManager context={context} modal={false}>
              {content}
            </FloatingFocusManager>
          ) : (
            content
          )}
        </FloatingPortal>
      )}
    </>
  );
};

export default OverlayTrigger;
