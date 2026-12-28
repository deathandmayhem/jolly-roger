import type { Placement } from "@floating-ui/react";
import {
  autoUpdate,
  flip,
  offset,
  shift,
  useClick,
  useDismiss,
  useFloating,
  useInteractions,
  useListNavigation,
  useRole,
} from "@floating-ui/react";
import type { ReactNode } from "react";
import { useCallback, useMemo, useRef, useState } from "react";
import DropdownContext from "./styling/DropdownContext";

// A menu that opens from a button. Contains a DropdownToggle and a DropdownMenu.
const Dropdown = ({
  placement = "bottom-start",
  children,
}: {
  placement?: Placement;
  children: ReactNode;
}) => {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const elementsRef = useRef<(HTMLElement | null)[]>([]);
  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement,
    whileElementsMounted: autoUpdate,
    middleware: [offset(4), flip({ padding: 8 }), shift({ padding: 8 })],
  });
  const interactions = useInteractions([
    useClick(context),
    useDismiss(context),
    useRole(context, { role: "menu" }),
    useListNavigation(context, {
      listRef: elementsRef,
      activeIndex,
      onNavigate: setActiveIndex,
      loop: true,
    }),
  ]);
  const close = useCallback(() => setOpen(false), []);
  const { getReferenceProps, getFloatingProps, getItemProps } = interactions;

  const dropdown = useMemo(
    () => ({
      open,
      close,
      refs,
      floatingStyles,
      context,
      activeIndex,
      elementsRef,
      getReferenceProps,
      getFloatingProps,
      getItemProps,
    }),
    [
      open,
      close,
      refs,
      floatingStyles,
      context,
      activeIndex,
      getReferenceProps,
      getFloatingProps,
      getItemProps,
    ],
  );
  return <DropdownContext value={dropdown}>{children}</DropdownContext>;
};

export default Dropdown;
