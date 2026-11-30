import { Routes, Route, Navigate } from 'react-router-dom'
import Login from './pages/Login.tsx'
import Register from './pages/Register.tsx'
import LoginFailed from './pages/LoginFailed.tsx'
import Landing from './pages/Landing.tsx'
import Home from './pages/Home.tsx'
import CheckEmail from './pages/CheckEmail.tsx'
import VerifyEmail from './pages/VerifyEmail.tsx'
import ForgotPassword from './pages/ForgotPassword.tsx'
import ResetPassword from './pages/ResetPassword.tsx'
import SessionOverview from './pages/SessionOverview.tsx'
import VehicleForm from './pages/VehicleForm.tsx'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/login-failed" element={<LoginFailed />} />
      <Route path="/home" element={<Home />} />
      <Route path="/check-email" element={<CheckEmail />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/sessions/:vehicleId/:sessionId" element={<SessionOverview />} />
      <Route path="/garage/new" element={<VehicleForm />} />
      <Route path="/garage/:vehicleId/edit" element={<VehicleForm />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App