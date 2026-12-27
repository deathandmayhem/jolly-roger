import Documents from "../../lib/models/Documents";
import documentsForPuzzleDeleteModal from "../../lib/publications/documentsForPuzzleDeleteModal";
import { huntMember } from "../access";
import definePublication from "./definePublication";

definePublication(documentsForPuzzleDeleteModal, {
  access: huntMember,
  run({ huntId }) {
    return Documents.find({
      hunt: huntId,
    });
  },
});
