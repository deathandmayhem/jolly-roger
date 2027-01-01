import {
  FloatingFocusManager,
  FloatingList,
  FloatingPortal,
} from "@floating-ui/react";
import type { ReactNode } from "react";
import styled from "styled-components";
import { useDropdown } from "./styling/DropdownContext";
import { fadeIn, raised } from "./styling/mixins";
import { layers } from "./styling/tokens";

const StyledMenu = styled.div`
  ${raised}
  ${fadeIn}
  z-index: ${layers.menu};
  min-width: 160px;
  max-height: 80vh;
  padding-block: 8px;
  overflow-y: auto;

  &:focus {
    outline: 0;
  }
`;

const DropdownMenu = ({ children }: { children: ReactNode }) => {
  const { open, refs, floatingStyles, context, elementsRef, getFloatingProps } =
    useDropdown();
  return (
    open && (
      <FloatingPortal>
        <FloatingFocusManager
          context={context}
          modal={false}
          initialFocus={refs.floating}
        >
          <StyledMenu
            ref={refs.setFloating}
            style={floatingStyles}
            {...getFloatingProps()}
          >
            <FloatingList elementsRef={elementsRef}>{children}</FloatingList>
          </StyledMenu>
        </FloatingFocusManager>
      </FloatingPortal>
    )
  );
};

export default DropdownMenu;
