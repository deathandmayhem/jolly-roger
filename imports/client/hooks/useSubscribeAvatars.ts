import avatars from "../../lib/publications/avatars";
import useTypedSubscribe from "./useTypedSubscribe";

export default function useSubscribeAvatars(huntId: string) {
  return useTypedSubscribe(avatars, { huntId });
}
