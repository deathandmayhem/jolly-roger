import type { ReactNode } from "react";

export interface TabProps {
  eventKey: string;
  title: ReactNode;
  children: ReactNode;
}

// Tabs looks at our props to render both the tab and its panel
const Tab = ({ children }: TabProps) => children;

export default Tab;
