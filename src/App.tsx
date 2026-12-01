import { Route, Routes } from 'react-router-dom';
import Layout from '@/components/layout/Layout';
import HomePage from '@/pages/HomePage';
import MaintenancePage from '@/pages/MaintenancePage';
import WishlistPage from '@/pages/WishlistPage';
import FinancesPage from '@/pages/FinancesPage';
import NotFoundPage from '@/pages/NotFoundPage';
import { DEFAULT_VEHICLE_ID } from '@/data';
import { VehicleProvider } from '@/state/VehicleProvider';

export default function App() {
  return (
    <VehicleProvider vehicleId={DEFAULT_VEHICLE_ID}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="maintenance" element={<MaintenancePage />} />
          <Route path="wishlist" element={<WishlistPage />} />
          <Route path="finances" element={<FinancesPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </VehicleProvider>
  );
}
