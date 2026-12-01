import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { PublicLayout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import AdminLayout from './pages/admin/AdminLayout';
import AdminBookings from './pages/admin/AdminBookings';
import AdminCatalog from './pages/admin/AdminCatalog';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminDestinations from './pages/admin/AdminDestinations';
import AdminEnquiries from './pages/admin/AdminEnquiries';
import AdminOfferings from './pages/admin/AdminOfferings';
import AdminUsers from './pages/admin/AdminUsers';
import Browse from './pages/Browse';
import Checkout from './pages/Checkout';
import Contact from './pages/Contact';
import DestinationDetail from './pages/DestinationDetail';
import Destinations from './pages/Destinations';
import Home from './pages/Home';
import { Login, Register } from './pages/Auth';
import MyBookings from './pages/MyBookings';
import NotFound from './pages/NotFound';
import OfferingDetail from './pages/OfferingDetail';
import Profile from './pages/Profile';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="destinations" element={<Destinations />} />
          <Route path="destinations/:slug" element={<DestinationDetail />} />
          <Route path="flights" element={<Browse key="flight" type="flight" />} />
          <Route path="trains" element={<Browse key="train" type="train" />} />
          <Route path="buses" element={<Browse key="bus" type="bus" />} />
          <Route path="tours" element={<Browse key="tour" type="tour" />} />
          <Route path="offerings/:id" element={<OfferingDetail />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="contact" element={<Contact />} />
          <Route path="checkout/:offeringId" element={<ProtectedRoute role="customer"><Checkout /></ProtectedRoute>} />
          <Route path="my-bookings" element={<ProtectedRoute role="customer"><MyBookings /></ProtectedRoute>} />
          <Route path="profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="admin" element={<ProtectedRoute role="admin"><AdminLayout /></ProtectedRoute>}>
          <Route index element={<AdminDashboard />} />
          <Route path="destinations" element={<AdminDestinations />} />
          <Route path="catalog" element={<AdminCatalog />} />
          <Route path="offerings" element={<AdminOfferings />} />
          <Route path="bookings" element={<AdminBookings />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="enquiries" element={<AdminEnquiries />} />
        </Route>
      </Routes>
    </>
  );
}
