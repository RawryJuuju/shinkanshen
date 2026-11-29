import { AppPage } from './pages/AppPage'
import { Landing } from './pages/Landing'
import { NotFound } from './pages/NotFound'
import { useRoute } from './router'

export default function App() {
  const route = useRoute()
  if (route === 'app') return <AppPage />
  if (route === 'landing') return <Landing />
  return <NotFound />
}
