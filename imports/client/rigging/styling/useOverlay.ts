import type { Placement } from "@floating-ui/react";
import {
  arrow,
  autoUpdate,
  flip,
  offset,
  shift,
  size,
  useFloating,
} from "@floating-ui/react";
import type { RefObject } from "react";
import { createContext, useRef } from "react";

export interface OverlayPosition {
  placement?: Placement;
  // Stay inside of this element instead of just inside the viewport, as long as
  // that doesn't cover up what we're pointing to
  boundary?: RefObject<HTMLElement | null>;
}

// Positioning that's shared by everything that points at another element
export const useOverlay = ({
  open,
  onOpenChange,
  placement = "top",
  boundary,
  target,
}: OverlayPosition & {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  target?: Element | null;
}) => {
  const arrowRef = useRef<SVGSVGElement>(null);
  const floating = useFloating({
    open,
    onOpenChange,
    placement,
    elements: target === undefined ? undefined : { reference: target },
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(8),
      flip({ padding: 8 }),
      shift(() => ({
        boundary: boundary?.current ?? undefined,
        padding: boundary?.current ? 0 : 8,
      })),
      size({
        padding: 8,
        apply({ availableWidth, availableHeight, elements }) {
          elements.floating.style.setProperty(
            "--available-width",
            `${availableWidth}px`,
          );
          elements.floating.style.setProperty(
            "--available-height",
            `${availableHeight}px`,
          );
        },
      }),
      arrow({ element: arrowRef, padding: 8 }),
    ],
  });
  return { ...floating, arrowRef };
};

// How a Tooltip or Popover finds out where it's supposed to be
export const OverlayContext = createContext<
  | (Pick<
      ReturnType<typeof useOverlay>,
      "arrowRef" | "context" | "floatingStyles" | "refs"
    > & {
      getFloatingProps: (
        props?: React.HTMLProps<HTMLElement>,
      ) => Record<string, unknown>;
    })
  | undefined
>(undefined);
