import { useEffect } from 'react'
import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom'
import { AppHeader } from '@/components/AppHeader'
import { FreePage } from '@/pages/FreePage'
import { LibraryPage } from '@/pages/LibraryPage'
import { PracticePage } from '@/pages/PracticePage'
import { useSettings } from '@/state/settings'

function AppLayout() {
  return (
    <div className="flex h-dvh flex-col">
      <AppHeader />
      <main className="min-h-0 flex-1">
        <Outlet />
      </main>
    </div>
  )
}

export default function App() {
  const skin = useSettings((s) => s.skin)
  useEffect(() => {
    document.documentElement.dataset.skin = skin
  }, [skin])

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<LibraryPage />} />
          <Route path="/free" element={<FreePage />} />
        </Route>
        <Route path="/practice/:songId" element={<PracticePage />} />
      </Routes>
    </BrowserRouter>
  )
}
