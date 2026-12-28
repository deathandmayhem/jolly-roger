import { faCaretDown } from "@fortawesome/free-solid-svg-icons/faCaretDown";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { ReactNode } from "react";
import Button, { type ButtonProps } from "./Button";
import { useDropdown } from "./styling/DropdownContext";

const DropdownToggle = ({
  children,
  ...props
}: Pick<ButtonProps, "variant" | "size" | "disabled" | "className"> & {
  children: ReactNode;
}) => {
  const { refs, getReferenceProps } = useDropdown();
  return (
    <Button ref={refs.setReference} {...getReferenceProps()} {...props}>
      {children} <FontAwesomeIcon icon={faCaretDown} />
    </Button>
  );
};

export default DropdownToggle;
