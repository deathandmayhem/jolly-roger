import type { KeyboardEvent, ReactElement } from "react";
import { useId, useRef } from "react";
import styled from "styled-components";
import { focusRing } from "./styling/mixins";
import { radius, tokens } from "./styling/tokens";
import type { TabProps } from "./Tab";

const TabList = styled.div`
  display: flex;
  margin-bottom: 16px;
  border-bottom: 1px solid ${tokens.border};
`;

const TabButton = styled.button`
  margin-bottom: -1px;
  padding: 7px 16px;
  border: 1px solid transparent;
  border-radius: ${radius.md} ${radius.md} 0 0;
  color: ${tokens.link};
  background: none;

  &:hover {
    color: ${tokens.linkHover};
    border-color: ${tokens.border};
  }

  &:focus-visible {
    ${focusRing()}
  }

  &[aria-selected="true"] {
    color: ${tokens.text};
    background-color: ${tokens.surface};
    border-color: ${tokens.border} ${tokens.border} ${tokens.surface};
  }
`;

const Tabs = ({
  activeKey,
  onSelect,
  children,
}: {
  activeKey: string;
  onSelect: (eventKey: string) => void;
  children: ReactElement<TabProps>[];
}) => {
  const idPrefix = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const tabs = children.map((child) => child.props);

  const onKeyDown = (e: KeyboardEvent) => {
    const offset = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!offset) return;
    e.preventDefault();
    const current = tabs.findIndex((tab) => tab.eventKey === activeKey);
    const next = (current + offset + tabs.length) % tabs.length;
    onSelect(tabs[next]!.eventKey);
    const buttons =
      listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]');
    buttons?.[next]?.focus();
  };

  return (
    <div>
      <TabList ref={listRef} role="tablist" onKeyDown={onKeyDown}>
        {tabs.map(({ eventKey, title }) => (
          <TabButton
            key={eventKey}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${eventKey}`}
            aria-controls={`${idPrefix}-panel-${eventKey}`}
            aria-selected={eventKey === activeKey}
            tabIndex={eventKey === activeKey ? 0 : -1}
            onClick={() => onSelect(eventKey)}
          >
            {title}
          </TabButton>
        ))}
      </TabList>
      {/* Keep hidden panels mounted, so that they don't lose their state */}
      {children.map((child) => (
        <div
          key={child.props.eventKey}
          role="tabpanel"
          id={`${idPrefix}-panel-${child.props.eventKey}`}
          aria-labelledby={`${idPrefix}-tab-${child.props.eventKey}`}
          hidden={child.props.eventKey !== activeKey}
        >
          {child}
        </div>
      ))}
    </div>
  );
};

export default Tabs;
