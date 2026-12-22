import { redirect } from 'next/navigation'
import { createClient } from '@/shared/lib/supabase/server'
import { safeNextPath } from '@/shared/lib/safe-redirect'
import { LoginCard } from './LoginCard'

export const metadata = {
  title: 'Iniciar Sesion | INMOGRID',
  description: 'Accede al ecosistema digital colaborativo de profesionales inmobiliarios.',
}

interface Props {
  searchParams: Promise<{ next?: string | string[] }>
}

export default async function LoginPage({ searchParams }: Props) {
  const { next: rawNext } = await searchParams
  const next = safeNextPath(typeof rawNext === 'string' ? rawNext : null, 'https://inmogrid.cl')

  // Server-side session check: skip the login page if already authenticated
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) {
    redirect(next)
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-neutral-950 px-4 py-12">
      <LoginCard next={next} />
    </main>
  )
}
