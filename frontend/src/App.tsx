import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { RouteTitleSync } from './components/RouteTitleSync'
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
const ExpertLayout = lazy(() =>
  import('./pages/ExpertApp/ExpertLayout').then((m) => ({
    default: m.ExpertLayout,
  })),
)
const ExpertLessonsPage = lazy(() =>
  import('./pages/ExpertApp/ExpertLessonsPage').then((m) => ({
    default: m.ExpertLessonsPage,
  })),
)
const ExpertSchedulePage = lazy(() =>
  import('./pages/ExpertApp/ExpertSchedulePage').then((m) => ({
    default: m.ExpertSchedulePage,
  })),
)
const ExpertStudentsPage = lazy(() =>
  import('./pages/ExpertApp/ExpertStudentsPage').then((m) => ({
    default: m.ExpertStudentsPage,
  })),
)
const ExpertMaterialsPage = lazy(() =>
  import('./pages/ExpertApp/ExpertMaterialsPage').then((m) => ({
    default: m.ExpertMaterialsPage,
  })),
)
const ExpertEarningsPage = lazy(() =>
  import('./pages/ExpertApp/ExpertEarningsPage').then((m) => ({
    default: m.ExpertEarningsPage,
  })),
)
const ExpertProfilePage = lazy(() =>
  import('./pages/ExpertApp/ExpertProfilePage').then((m) => ({
    default: m.ExpertProfilePage,
  })),
)
const AdminPage = lazy(() =>
  import('./pages/AdminApp/AdminPage').then((m) => ({
    default: m.AdminPage,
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
const LessonRoomPage = lazy(() =>
  import('./pages/LessonRoom/LessonRoomPage').then((m) => ({
    default: m.LessonRoomPage,
  })),
)
const StudentLessonsPage = lazy(() =>
  import('./pages/StudentApp/StudentLessonsPage').then((m) => ({
    default: m.StudentLessonsPage,
  })),
)
const StudentMaterialsPage = lazy(() =>
  import('./pages/StudentApp/StudentMaterialsPage').then((m) => ({
    default: m.StudentMaterialsPage,
  })),
)
const StudentRecordingsPage = lazy(() =>
  import('./pages/StudentApp/StudentRecordingsPage').then((m) => ({
    default: m.StudentRecordingsPage,
  })),
)
const StudentProfilePage = lazy(() =>
  import('./pages/StudentApp/StudentProfilePage').then((m) => ({
    default: m.StudentProfilePage,
  })),
)
const StudentTariffsPage = lazy(() =>
  import('./pages/StudentApp/StudentTariffsPage').then((m) => ({
    default: m.StudentTariffsPage,
  })),
)

function App() {
  return (
    <BrowserRouter>
      <RouteTitleSync />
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
              <Route path="lessons" element={<StudentLessonsPage />} />
              <Route
                path="subscriptions"
                element={<Navigate to="/student/profile" replace />}
              />
              <Route path="tariffs" element={<StudentTariffsPage />} />
              <Route path="materials" element={<StudentMaterialsPage />} />
              <Route path="recordings" element={<StudentRecordingsPage />} />
              <Route path="profile" element={<StudentProfilePage />} />
            </Route>

            <Route path="/lesson/:lessonId" element={<LessonRoomPage />} />
            <Route path="/admin" element={<AdminPage />} />

            <Route path="/expert" element={<ExpertLayout />}>
              <Route index element={<Navigate to="lessons" replace />} />
              <Route path="lessons" element={<ExpertLessonsPage />} />
              <Route path="schedule" element={<ExpertSchedulePage />} />
              <Route path="students" element={<ExpertStudentsPage />} />
              <Route path="materials" element={<ExpertMaterialsPage />} />
              <Route path="earnings" element={<ExpertEarningsPage />} />
              <Route path="profile" element={<ExpertProfilePage />} />
            </Route>
            <Route path="/" element={<Navigate to="/welcome" replace />} />
            <Route path="*" element={<Navigate to="/welcome" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
