import mediasoupGetTurnConfig from "../../methods/mediasoupGetTurnConfig";
import { admin } from "../access";
import generateTurnConfig from "../generateTurnConfig";
import defineMethod from "./defineMethod";

defineMethod(mediasoupGetTurnConfig, {
  access: admin,
  run() {
    return generateTurnConfig();
  },
});
