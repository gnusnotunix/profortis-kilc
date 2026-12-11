import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './context/AuthContext'
import { DashboardStubPage } from './pages/DashboardStub/DashboardStubPage'
import { ExpertGatePage } from './pages/ExpertGate/ExpertGatePage'
import { PasswordResetPage } from './pages/PasswordReset/PasswordResetPage'
import { CatalogPage } from './pages/StudentApp/CatalogPage'
import { ExpertDetailPage } from './pages/StudentApp/ExpertDetailPage'
import { StudentLayout } from './pages/StudentApp/StudentLayout'
import {
  StudentLessonsPreview,
  StudentSectionStub,
} from './pages/StudentApp/StudentSectionStub'
import { UserGatePage } from './pages/UserGate/UserGatePage'
import { WelcomePage } from './pages/WelcomePage/WelcomePage'

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/welcome" element={<WelcomePage />} />
          <Route path="/Usergate" element={<UserGatePage />} />
          <Route path="/usergate" element={<UserGatePage />} />
          <Route path="/ExpertGate" element={<ExpertGatePage />} />
          <Route path="/expertgate" element={<ExpertGatePage />} />
          <Route path="/password/reset" element={<PasswordResetPage />} />

          <Route path="/student" element={<StudentLayout />}>
            <Route index element={<Navigate to="catalog" replace />} />
            <Route path="catalog" element={<CatalogPage />} />
            <Route path="experts/:expertId" element={<ExpertDetailPage />} />
            <Route path="lessons" element={<StudentLessonsPreview />} />
            <Route
              path="subscriptions"
              element={<StudentSectionStub section="subscriptions" />}
            />
            <Route
              path="materials"
              element={<StudentSectionStub section="materials" />}
            />
            <Route
              path="recordings"
              element={<StudentSectionStub section="recordings" />}
            />
            <Route
              path="profile"
              element={<StudentSectionStub section="profile" />}
            />
          </Route>

          <Route
            path="/expert"
            element={<DashboardStubPage expectedRole="expert" />}
          />
          <Route path="/" element={<Navigate to="/welcome" replace />} />
          <Route path="*" element={<Navigate to="/welcome" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
