import { shouldWarnOnUnload } from "../methods/TypedMethod";

// oxlint-disable-next-line unicorn/prefer-add-event-listener -- onbeforeunload's return value triggers the confirmation dialog
window.onbeforeunload = () => {
  if (shouldWarnOnUnload()) {
    return (
      "There are requests to the server that are still pending. If you " +
      "navigate away from this page, those changes may be lost."
    );
  }
  return undefined;
};
