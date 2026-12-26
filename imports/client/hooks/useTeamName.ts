import { useTracker } from "meteor/react-meteor-data";
import teamNamePublication from "../../lib/publications/teamName";
import TeamName from "../TeamName";
import useTypedSubscribe from "./useTypedSubscribe";

const useTeamName = () => {
  const teamNameLoading = useTypedSubscribe(teamNamePublication);
  const teamName = useTracker(() => {
    return TeamName.findOne("teamName")?.name ?? "Default Team Name";
  }, []);
  return {
    teamName,
    teamNameLoading,
  };
};

export default useTeamName;
