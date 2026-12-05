import { lazy, Suspense } from "react";
import { createBrowserRouter } from "react-router-dom";
import { AppShell } from "../layout/AppShell";

// Lazy loaded so navigating to a page you've never visited doesn't cost
// anything on first paint - per the performance rules, nothing heavy
// loads before it's needed.
const HomePage = lazy(() => import("../pages/Home"));
const AlexPage = lazy(() => import("../pages/Alex"));
const StudyPage = lazy(() => import("../pages/Study"));
const ServersPage = lazy(() => import("../pages/Servers"));
const NetworkPage = lazy(() => import("../pages/Network"));
const CommunicationPage = lazy(() => import("../pages/Communication"));
const MediaPage = lazy(() => import("../pages/Media"));
const MusicPage = lazy(() => import("../pages/Music"));
const MovilPage = lazy(() => import("../pages/Movil"));
const RoomPage = lazy(() => import("../pages/Room"));
const UtilitiesPage = lazy(() => import("../pages/Utilities"));
const SettingsPage = lazy(() => import("../pages/Settings"));

export const router = createBrowserRouter([
  // Phone page - outside AppShell (no Status Bar / Dock / presence lock).
  {
    path: "/movil",
    element: (
      <Suspense fallback={null}>
        <MovilPage />
      </Suspense>
    ),
  },
  {
    element: <AppShell />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/alex", element: <AlexPage /> },
      { path: "/study", element: <StudyPage /> },
      { path: "/servers", element: <ServersPage /> },
      { path: "/network", element: <NetworkPage /> },
      { path: "/communication", element: <CommunicationPage /> },
      { path: "/media", element: <MediaPage /> },
      { path: "/music", element: <MusicPage /> },
      { path: "/room", element: <RoomPage /> },
      { path: "/utilities", element: <UtilitiesPage /> },
      { path: "/settings", element: <SettingsPage /> },
    ],
  },
]);
