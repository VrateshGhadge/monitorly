import { Routes, Route } from "react-router-dom";
import DashboardLayout from "./DashboardLayout";
import OverviewPage from "./OverviewPage";
import MonitorsPage from "./MonitorsPage";
import MonitorDetailsPage from "./MonitorDetailsPage";
import AlertsPage from "./AlertsPage";
import SettingsPage from "./SettingsPage";
import NotFoundPage from "../NotFoundPage";

/** All dashboard pages, downloaded together the first time one is opened. */
export default function DashboardRoutes() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="monitors" element={<MonitorsPage />} />
        <Route path="monitors/:slug" element={<MonitorDetailsPage />} />
        <Route path="alerts" element={<AlertsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
