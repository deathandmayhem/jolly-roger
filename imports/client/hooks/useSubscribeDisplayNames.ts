import displayNames from "../../lib/publications/displayNames";
import useTypedSubscribe from "./useTypedSubscribe";

export default function useSubscribeDisplayNames(huntId: string) {
  return useTypedSubscribe(displayNames, { huntId });
}
