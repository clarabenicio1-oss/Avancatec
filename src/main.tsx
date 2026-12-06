import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import './styles/base.css'
import './styles/site.css'
import { AuthProvider } from './lib/auth'
import { ToastProvider, Spinner } from './components/ui'
import { SiteLayout, RequireAuth } from './components/Layout'
import Home from './pages/Home'
import Opportunities from './pages/Opportunities'
import OpportunityDetail from './pages/OpportunityDetail'
import { Login, Signup, ForgotPassword, ResetPassword } from './pages/Auth'
import { About, Companies, Privacy, NotFound } from './pages/Info'

const ProfilePage = lazy(() => import('./pages/Profile'))
const ResumePage = lazy(() => import('./pages/Resume'))
const MyApplications = lazy(() => import('./pages/MyApplications'))
const AdminLayout = lazy(() => import('./admin/AdminLayout'))
const Dashboard = lazy(() => import('./admin/Dashboard'))
const AdminOpportunities = lazy(() => import('./admin/Opportunities'))
const OpportunityForm = lazy(() => import('./admin/OpportunityForm'))
const AdminApplications = lazy(() => import('./admin/Applications'))
const AdminCandidates = lazy(() => import('./admin/Candidates'))
const AdminMessages = lazy(() => import('./admin/Messages'))

const Lazy = ({ children }: { children: React.ReactNode }) => <Suspense fallback={<div className="page"><Spinner /></div>}>{children}</Suspense>

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route element={<SiteLayout />}>
              <Route index element={<Home />} />
              <Route path="vagas" element={<Opportunities />} />
              <Route path="vagas/:id" element={<OpportunityDetail />} />
              <Route path="entrar" element={<Login />} />
              <Route path="cadastro" element={<Signup />} />
              <Route path="recuperar-senha" element={<ForgotPassword />} />
              <Route path="nova-senha" element={<ResetPassword />} />
              <Route path="perfil" element={<RequireAuth><Lazy><ProfilePage /></Lazy></RequireAuth>} />
              <Route path="perfil/curriculo" element={<RequireAuth><Lazy><ResumePage /></Lazy></RequireAuth>} />
              <Route path="candidaturas" element={<RequireAuth><Lazy><MyApplications /></Lazy></RequireAuth>} />
              <Route path="empresas" element={<Companies />} />
              <Route path="sobre" element={<About />} />
              <Route path="privacidade" element={<Privacy />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route path="admin" element={<Lazy><AdminLayout /></Lazy>}>
              <Route index element={<Lazy><Dashboard /></Lazy>} />
              <Route path="vagas" element={<Lazy><AdminOpportunities /></Lazy>} />
              <Route path="vagas/nova" element={<Lazy><OpportunityForm /></Lazy>} />
              <Route path="vagas/:id" element={<Lazy><OpportunityForm /></Lazy>} />
              <Route path="candidaturas" element={<Lazy><AdminApplications /></Lazy>} />
              <Route path="candidatos" element={<Lazy><AdminCandidates /></Lazy>} />
              <Route path="mensagens" element={<Lazy><AdminMessages /></Lazy>} />
            </Route>
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
