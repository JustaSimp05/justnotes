import { AppLayout } from './components/AppLayout'

export default function App() {
  return (
    <AppLayout
      menuLabel="Abrir menú"
      sidebar={
        <div className="p-4">
          <p className="text-lg font-semibold">JustNotes</p>
          <p className="mt-4 text-sm text-ink-muted">Aquí aparecerán tus carpetas y notas.</p>
        </div>
      }
    >
      <h1 className="text-2xl font-semibold">Bienvenido a JustNotes</h1>
      <p className="mt-2 text-ink-muted">
        Tu espacio para escribir, ordenar y encontrar tus ideas.
      </p>
    </AppLayout>
  )
}
