import type { useFloating, useInteractions } from "@floating-ui/react";
import { createContext, use } from "react";

type Interactions = ReturnType<typeof useInteractions>;

const DropdownContext = createContext<
  | (Pick<
      ReturnType<typeof useFloating>,
      "context" | "floatingStyles" | "refs"
    > &
      Interactions & {
        open: boolean;
        close: () => void;
        activeIndex: number | null;
        elementsRef: React.RefObject<(HTMLElement | null)[]>;
      })
  | undefined
>(undefined);

export const useDropdown = () => {
  const dropdown = use(DropdownContext);
  if (!dropdown) {
    throw new Error("This component must be in a Dropdown");
  }
  return dropdown;
};

export default DropdownContext;
