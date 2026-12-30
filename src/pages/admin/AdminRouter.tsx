import { Navigate, Route, Routes } from "react-router-dom";
import { AdminAuthProvider, AdminRouteGuard } from "./AdminAuth";
import { AdminDashboard } from "./AdminDashboard";
import { AdminLayout } from "./AdminLayout";
import { AdminLoginPage } from "./AdminLoginPage";
import {
  AdminApiHealthPage,
  AdminDatabaseHealthPage,
  AdminResourcePage,
  AdminSettingsPage,
} from "./AdminResourcePage";

export function AdminRouter() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="login" element={<AdminLoginPage />} />
        <Route element={<AdminRouteGuard />}>
          <Route element={<AdminLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="import" element={<AdminResourcePage resource="imports" title="Data import" description="Import jobs recorded in the database" />} />
            <Route path="competitions" element={<AdminResourcePage resource="competitions" title="Competitions" description="Competition records and provider identifiers" />} />
            <Route path="seasons" element={<AdminResourcePage resource="seasons" title="Seasons" description="Verified competition seasons stored in Supabase" />} />
            <Route path="matches" element={<AdminResourcePage resource="matches" title="Matches" description="Fixtures, results, and match state" />} />
            <Route path="players" element={<AdminResourcePage resource="players" title="Players" description="Player profiles and source records" />} />
            <Route path="teams" element={<AdminResourcePage resource="teams" title="Teams" description="Team records and classifications" />} />
            <Route path="venues" element={<AdminResourcePage resource="venues" title="Venues" description="Venue records stored in Supabase" />} />
            <Route path="statistics" element={<AdminResourcePage resource="statistics" title="Statistics" description="Aggregated player statistics currently stored in the database" />} />
            <Route path="rankings" element={<AdminResourcePage resource="rankings" title="Rankings" description="Provider ranking snapshots" />} />
            <Route path="records" element={<AdminResourcePage resource="records" title="Records" description="Cricket records stored in Supabase" />} />
            <Route path="media" element={<AdminResourcePage resource="media" title="Media" description="Provider media metadata and raw import records" />} />
            <Route path="import-history" element={<AdminResourcePage resource="imports" title="Import history" description="Previous and active import jobs" />} />
            <Route path="api-health" element={<AdminApiHealthPage />} />
            <Route path="database-health" element={<AdminDatabaseHealthPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
            <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
          </Route>
        </Route>
      </Routes>
    </AdminAuthProvider>
  );
}
