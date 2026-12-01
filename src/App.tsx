import { useEffect } from 'react'
import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom'
import { audio } from '@/audio/engine'
import { AppHeader } from '@/components/AppHeader'
import { autoConnectMidi } from '@/instrument/webMidi'
import { FreePage } from '@/pages/FreePage'
import { LibraryPage } from '@/pages/LibraryPage'
import { PracticePage } from '@/pages/PracticePage'
import { useLibrary } from '@/songs/library'
import { tileDataUrl } from '@/skins/minecraft/textures'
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
    const el = document.documentElement
    el.dataset.skin = skin
    if (skin === 'minecraft') el.style.setProperty('--page-texture', tileDataUrl('deepslate'))
    else el.style.removeProperty('--page-texture')
  }, [skin])

  useEffect(() => {
    void useLibrary.getState().load()
    autoConnectMidi()

    const init = () => {
      void audio.init()
      window.removeEventListener('pointerdown', init, true)
      window.removeEventListener('keydown', init, true)
    }
    const resume = () => audio.resume()
    window.addEventListener('pointerdown', init, true)
    window.addEventListener('keydown', init, true)
    window.addEventListener('pointerdown', resume, true)
    // Touch input can unlock a suspended AudioContext on release.
    window.addEventListener('pointerup', resume, true)
    window.addEventListener('keydown', resume, true)
    return () => {
      window.removeEventListener('pointerdown', init, true)
      window.removeEventListener('keydown', init, true)
      window.removeEventListener('pointerdown', resume, true)
      window.removeEventListener('pointerup', resume, true)
      window.removeEventListener('keydown', resume, true)
    }
  }, [])

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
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
