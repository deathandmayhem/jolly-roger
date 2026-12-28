import { createContext } from "react";

const ToggleGroupContext = createContext<
  | {
      name: string;
      value: string;
      onChange: (value: string) => void;
    }
  | undefined
>(undefined);

export default ToggleGroupContext;
