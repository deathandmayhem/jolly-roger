import { Meteor } from "meteor/meteor";
import { useEffect, useRef } from "react";
import styled from "styled-components";
import { useGridOverlayState } from "../hooks/persisted-state";
import { layers } from "../rigging/styling/tokens";

const lines = (direction: string, size: number, color: string) =>
  `repeating-linear-gradient(${direction}, ${color} 0 1px, transparent 1px ${size}px)`;

// Not theme colors, so that the grid stands out from whatever it's covering
const minor = "rgb(255 0 128 / 22%)";
const major = "rgb(0 140 255 / 55%)";

const Grid = styled.div`
  position: fixed;
  inset: 0;
  z-index: ${layers.gridOverlay};
  pointer-events: none;
  background-image:
    ${lines("to right", 64, major)}, ${lines("to bottom", 64, major)},
    ${lines("to right", 8, minor)}, ${lines("to bottom", 8, minor)};
  background-size: 64px 64px;
`;

const VisibleGrid = () => {
  const ref = useRef<HTMLDivElement>(null);

  // Keep the grid anchored to the top left of the page, not of the window
  useEffect(() => {
    const align = () => {
      if (ref.current) {
        ref.current.style.backgroundPosition = `${-window.scrollX}px ${-window.scrollY}px`;
      }
    };
    align();
    window.addEventListener("scroll", align, { passive: true });
    return () => window.removeEventListener("scroll", align);
  }, []);

  return <Grid ref={ref} aria-hidden />;
};

// Draws an 8px grid over the whole page, for checking how things line up.
// Toggle it from the sail page, or with Alt+Shift+G in development.
const GridOverlay = () => {
  const [show, setShow] = useGridOverlayState();

  useEffect(() => {
    if (!Meteor.isDevelopment) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      // Alt changes e.key on a Mac, so check the physical key
      if (
        e.code === "KeyG" &&
        e.altKey &&
        e.shiftKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.repeat
      ) {
        e.preventDefault();
        setShow((prev) => !prev);
      }
    };
    // Capture, so that it works no matter what has focus
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [setShow]);

  return show ? <VisibleGrid /> : null;
};

export default GridOverlay;
