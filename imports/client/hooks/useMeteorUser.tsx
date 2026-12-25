import { Meteor } from "meteor/meteor";
import { useTracker } from "meteor/react-meteor-data";
import type React from "react";
import { createContext, useContext } from "react";

const MeteorUserContext = createContext<Meteor.User | undefined>(undefined);
// Separate from MeteorUserContext so that components which only need the ID
// don't rerender when other fields of the user change.
const MeteorUserIdContext = createContext<string | undefined>(undefined);

// Renders nothing until the logged-in user's document is available, so that
// descendants never see a missing user. On logout, this unmounts descendants
// before they can render without one, which wouldn't be guaranteed if each
// called Meteor.user() in its own tracker.
export const MeteorUserProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const user = useTracker(() => Meteor.user(), []);
  if (!user) {
    return null;
  }
  return (
    <MeteorUserIdContext.Provider value={user._id}>
      <MeteorUserContext.Provider value={user}>
        {children}
      </MeteorUserContext.Provider>
    </MeteorUserIdContext.Provider>
  );
};

// Unlike Meteor.user(), never returns null: these throw if used on a page that
// isn't wrapped in AuthenticatedPage.
export const useMeteorUser = (): Meteor.User => {
  const user = useContext(MeteorUserContext);
  if (!user) {
    throw new Error("useMeteorUser must be used within AuthenticatedPage");
  }
  return user;
};

export const useMeteorUserId = (): string => {
  const userId = useContext(MeteorUserIdContext);
  if (!userId) {
    throw new Error("useMeteorUserId must be used within AuthenticatedPage");
  }
  return userId;
};
