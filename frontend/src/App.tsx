import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { WelcomePage } from './pages/WelcomePage/WelcomePage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/welcome" element={<WelcomePage />} />
        <Route path="/" element={<Navigate to="/welcome" replace />} />
        <Route path="*" element={<Navigate to="/welcome" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
