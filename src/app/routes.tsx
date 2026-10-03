import { Navigate, type RouteObject } from "react-router";
import { MatchupPage } from "@/features/matchup/MatchupPage";
import { MovesPage } from "@/features/moves/MovesPage";
import { TeamPage } from "@/features/teams/TeamPage";
import { TeamsRedirect } from "@/features/teams/TeamsRedirect";
import { ValuationPage } from "@/features/valuation/ValuationPage";
import { Layout } from "./Layout";

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/valuations" replace /> },
      { path: "valuations", element: <ValuationPage /> },
      { path: "moves", element: <MovesPage /> },
      { path: "teams", element: <TeamsRedirect /> },
      { path: "teams/:team", element: <TeamPage /> },
      { path: "matchup", element: <MatchupPage /> },
    ],
  },
];
