import type { ReactNode } from "react";
import { useMemo } from "react";
import ButtonGroup from "./ButtonGroup";
import ToggleGroupContext from "./styling/ToggleGroupContext";

// A set of radio buttons that look like a ButtonGroup of ToggleButtons
const ToggleButtonGroup = <T extends string>({
  name,
  value,
  onChange,
  className,
  children,
}: {
  name: string;
  value: T;
  onChange: (value: T) => void;
  className?: string;
  children: ReactNode;
}) => {
  const context = useMemo(
    () => ({ name, value, onChange: (v: string) => onChange(v as T) }),
    [name, value, onChange],
  );
  return (
    <ToggleGroupContext value={context}>
      <ButtonGroup role="radiogroup" className={className}>
        {children}
      </ButtonGroup>
    </ToggleGroupContext>
  );
};

export default ToggleButtonGroup;
