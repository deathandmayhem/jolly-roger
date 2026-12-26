import type { Meteor } from "meteor/meteor";

export const makeHuntFilterTransform = (
  hunts: string[] = [],
): ((user: Partial<Meteor.User>) => Partial<Meteor.User>) => {
  const huntSet = new Set(hunts);
  return (u) => {
    if (u.hunts) {
      return {
        ...u,
        hunts: u.hunts?.filter((h) => huntSet.has(h)),
      };
    }
    return u;
  };
};

// For privacy, only expose the primary email (emails[0]) to other users.
export const filterToPrimaryEmail = (
  u: Partial<Meteor.User>,
): Partial<Meteor.User> => {
  if (u.emails) {
    return { ...u, emails: u.emails.slice(0, 1) };
  }
  return u;
};
