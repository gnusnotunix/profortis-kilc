import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './context/AuthContext'

const WelcomePage = lazy(() =>
  import('./pages/WelcomePage/WelcomePage').then((m) => ({
    default: m.WelcomePage,
  })),
)
const UserGatePage = lazy(() =>
  import('./pages/UserGate/UserGatePage').then((m) => ({
    default: m.UserGatePage,
  })),
)
const ExpertGatePage = lazy(() =>
  import('./pages/ExpertGate/ExpertGatePage').then((m) => ({
    default: m.ExpertGatePage,
  })),
)
const DashboardStubPage = lazy(() =>
  import('./pages/DashboardStub/DashboardStubPage').then((m) => ({
    default: m.DashboardStubPage,
  })),
)
const StudentLayout = lazy(() =>
  import('./pages/StudentApp/StudentLayout').then((m) => ({
    default: m.StudentLayout,
  })),
)
const CatalogPage = lazy(() =>
  import('./pages/StudentApp/CatalogPage').then((m) => ({
    default: m.CatalogPage,
  })),
)
const ExpertDetailPage = lazy(() =>
  import('./pages/StudentApp/ExpertDetailPage').then((m) => ({
    default: m.ExpertDetailPage,
  })),
)
const StudentLessonsPreview = lazy(() =>
  import('./pages/StudentApp/StudentSectionStub').then((m) => ({
    default: m.StudentLessonsPreview,
  })),
)
const StudentSectionStub = lazy(() =>
  import('./pages/StudentApp/StudentSectionStub').then((m) => ({
    default: m.StudentSectionStub,
  })),
)

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<div style={{ minHeight: '100vh' }} aria-busy="true" />}>
          <Routes>
            <Route path="/welcome" element={<WelcomePage />} />
            <Route path="/Usergate" element={<UserGatePage />} />
            <Route path="/usergate" element={<UserGatePage />} />
            <Route path="/ExpertGate" element={<ExpertGatePage />} />
            <Route path="/expertgate" element={<ExpertGatePage />} />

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
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
