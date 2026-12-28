import { configure } from "@testing-library/react";
import * as chai from "chai";
import chaiAsPromised from "chai-as-promised";

chai.use(chaiAsPromised);

// the app renders under StrictMode
configure({ reactStrictMode: true });

import "./unit/imports/client/chatNotificationGroups";
import "./unit/imports/client/components/CallSection";
import "./unit/imports/client/components/InsertImage";
import "./unit/imports/client/components/PuzzleListControls";
import "./unit/imports/client/components/PuzzleSection";
import "./unit/imports/client/components/SearchInput";
import "./unit/imports/client/hooks/useMeteorUser";
import "./unit/imports/client/hooks/useObservedFind";
import "./unit/imports/client/hooks/useSearchString";
import "./unit/imports/lib/buildPuzzleList";
import "./unit/imports/lib/calendarTimeFormat";
import "./unit/imports/lib/dingwordLogic";
import "./unit/imports/lib/inferPuzzleTitle";
import "./unit/imports/lib/permission_stubs";
import "./unit/imports/lib/permissions";
import "./unit/imports/lib/puzzle-sort-and-group";
import "./unit/imports/lib/relativeTimeFormat";
import "./unit/imports/lib/TypedPublication";
import "./unit/imports/lib/ValidateSelector";
import "./unit/imports/lib/ValidateShape";
import "./unit/imports/methods/TypedMethod";

import "./unit/imports/client/rigging/Button";
import "./unit/imports/client/rigging/Dropdown";
import "./unit/imports/client/rigging/Forms";
import "./unit/imports/client/rigging/Modal";
import "./unit/imports/client/rigging/OverlayTrigger";
import "./unit/imports/client/useAttentionReport";

import "./acceptance/attentionReporting";
import "./acceptance/authentication";
import "./acceptance/chatActions";
import "./acceptance/chatHooks";
import "./acceptance/deletedPuzzleCall";
import "./acceptance/emails";
import "./acceptance/firehose";
import "./acceptance/huntMembershipChecks";
import "./acceptance/huntRoles";
import "./acceptance/profiles";
import "./acceptance/publicationArgs";
import "./acceptance/typedMethods";
import "./acceptance/updatePuzzle";
import "./acceptance/smoke";
