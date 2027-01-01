import React from "react";
import type { RouteObject } from "react-router";
import { Navigate } from "react-router";
import AddPuzzlePage from "./AddPuzzlePage";
import AllProfileListPage from "./AllProfileListPage";
import AnnouncementsPage from "./AnnouncementsPage";
import AuthenticatedPage from "./AuthenticatedPage";
import FirehosePage from "./FirehosePage";
import GuessQueuePage from "./GuessQueuePage";
import HuntApp from "./HuntApp";
import HuntersApp from "./HuntersApp";
import HuntListApp from "./HuntListApp";
import HuntListPage from "./HuntListPage";
import HuntProfileListPage from "./HuntProfileListPage";
import HuntTagManagerPage from "./HuntTagManagerPage";
import ProfilePage from "./ProfilePage";
import PuzzleListPage from "./PuzzleListPage";
import PuzzlePage from "./PuzzlePage";
import UserInvitePage from "./UserInvitePage";
import UsersApp from "./UsersApp";

const HuntEditPage = React.lazy(() => import("./HuntEditPage"));
const SetupPage = React.lazy(() => import("./SetupPage"));
const RTCDebugPage = React.lazy(() => import("./RTCDebugPage"));
const SailPage = React.lazy(() => import("./SailPage"));

/* Authenticated routes - if user not logged in, get redirected to /login */
export const AuthenticatedRouteList: RouteObject[] = [
  {
    path: "/hunts",
    element: <HuntListApp />,
    children: [
      { path: "addpuzzle", element: <AddPuzzlePage /> },
      {
        path: ":huntId",
        element: <HuntApp />,
        children: [
          { path: "announcements", element: <AnnouncementsPage /> },
          { path: "firehose", element: <FirehosePage /> },
          { path: "guesses", element: <GuessQueuePage /> },
          {
            path: "hunters",
            element: <HuntersApp />,
            children: [
              { path: "", element: <HuntProfileListPage /> },
              { path: "invite", element: <UserInvitePage /> },
              { path: ":userId", element: <ProfilePage /> },
            ],
          },
          { path: "puzzles/:puzzleId", element: <PuzzlePage /> },
          { path: "puzzles", element: <PuzzleListPage /> },
          { path: "tags", element: <HuntTagManagerPage /> },
          { path: "edit", element: <HuntEditPage /> },
          { path: "", element: <Navigate to="puzzles" replace /> },
        ],
      },
      { path: "new", element: <HuntEditPage /> },
      { path: "", element: <HuntListPage /> },
    ],
  },
  {
    path: "/users",
    element: <UsersApp />,
    children: [
      { path: ":userId", element: <ProfilePage /> },
      { path: "", element: <AllProfileListPage /> },
    ],
  },
  { path: "/setup", element: <SetupPage /> },
  { path: "/rtcdebug", element: <RTCDebugPage /> },
  { path: "/sail", element: <SailPage /> },
].map((r) => {
  return Object.assign(r, {
    element: <AuthenticatedPage>{r.element}</AuthenticatedPage>,
  });
});
