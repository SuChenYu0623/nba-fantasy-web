import { Navigate, type RouteObject } from "react-router";
import { MovesPage } from "@/features/moves/MovesPage";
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
    ],
  },
];
