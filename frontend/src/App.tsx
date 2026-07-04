import { Routes, Route } from 'react-router-dom';
import Navbar from './components/layout/Navbar';
import ProtectedRoute from './components/layout/ProtectedRoute';

import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import BrowseEvents from './pages/customer/BrowseEvents';
import EventDetail from './pages/customer/EventDetail';
import MyBookings from './pages/customer/MyBookings';
import WaitlistOffer from './pages/customer/WaitlistOffer';
import CreateEvent from './pages/organiser/CreateEvent';
import Dashboard from './pages/organiser/Dashboard';
import CreateVenue from './pages/admin/CreateVenue';

export default function App() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <Routes>
        <Route path="/" element={<BrowseEvents />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/events/:id" element={<EventDetail />} />
        <Route path="/waitlist/offer/:token" element={<ProtectedRoute><WaitlistOffer /></ProtectedRoute>} />

        <Route path="/my-bookings" element={<ProtectedRoute roles={['CUSTOMER']}><MyBookings /></ProtectedRoute>} />

        <Route path="/organiser/events/new" element={<ProtectedRoute roles={['ORGANISER']}><CreateEvent /></ProtectedRoute>} />
        <Route path="/organiser/dashboard" element={<ProtectedRoute roles={['ORGANISER']}><Dashboard /></ProtectedRoute>} />

        <Route path="/admin/venues/new" element={<ProtectedRoute roles={['ADMIN']}><CreateVenue /></ProtectedRoute>} />
      </Routes>
    </div>
  );
}
