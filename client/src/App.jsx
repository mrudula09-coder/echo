import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import './App.css'

import Books from './pages/Books'
import BookDetail from './pages/BookDetail'
import Record from './pages/Record'
import Recordings from './pages/Recordings'
import Login from './pages/Login'
import Register from './pages/Register'
import Mood from './pages/Mood'
import Exam from './pages/Exam'

import { getToken, setToken } from './api'

function RequireAuth({ token, children }) {
  const location = useLocation()
  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  return children
}

function App() {
  const nav = useNavigate()
  const token = getToken()

  function logout() {
    setToken('')
    nav('/login')
  }

  return (
    <div className="appShell">
      <header className="topbar">
        <div className="brand">
          <span className="brandMark">diglib</span>
          <span className="brandSub">books + audio</span>
        </div>
        {token ? (
          <nav className="nav">
            <NavLink to="/" end>
              Books
            </NavLink>
            <NavLink to="/mood">Mood</NavLink>
            <NavLink to="/exam">Exam</NavLink>
            <NavLink to="/record">Audio Books</NavLink>
            <NavLink to="/recordings">Recordings</NavLink>
            <button type="button" onClick={logout} className="linkButton">
              Logout
            </button>
          </nav>
        ) : (
          <nav className="nav">
            <NavLink to="/login">Login</NavLink>
            <NavLink to="/register">Register</NavLink>
          </nav>
        )}
      </header>

      <main className="content">
        <Routes>
          <Route path="/login" element={token ? <Navigate to="/" replace /> : <Login />} />
          <Route
            path="/register"
            element={token ? <Navigate to="/" replace /> : <Register />}
          />

          <Route
            path="/"
            element={
              <RequireAuth token={token}>
                <Books />
              </RequireAuth>
            }
          />
          <Route
            path="/books/:id"
            element={
              <RequireAuth token={token}>
                <BookDetail />
              </RequireAuth>
            }
          />
          <Route
            path="/mood"
            element={
              <RequireAuth token={token}>
                <Mood />
              </RequireAuth>
            }
          />
          <Route
            path="/exam"
            element={
              <RequireAuth token={token}>
                <Exam />
              </RequireAuth>
            }
          />
          <Route
            path="/record"
            element={
              <RequireAuth token={token}>
                <Record />
              </RequireAuth>
            }
          />
          <Route
            path="/recordings"
            element={
              <RequireAuth token={token}>
                <Recordings />
              </RequireAuth>
            }
          />

          <Route
            path="*"
            element={token ? <p className="error">Not found.</p> : <Navigate to="/login" replace />}
          />
        </Routes>
      </main>
    </div>
  )
}

export default App
