import type { ProfileFields } from "../lib/models/User";

const profileFields: Record<ProfileFields, 1> = {
  displayName: 1,
  googleAccount: 1,
  discordAccount: 1,
  phoneNumber: 1,
  dingwords: 1,
  customAvatar: 1,
};

export default profileFields;
