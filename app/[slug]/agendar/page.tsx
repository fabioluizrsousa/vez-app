import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { isDemoSlug } from "../../_lib/demo"
import { redirectIfRenamed } from "../../_lib/slug-redirects"
import { db } from "../../_lib/prisma"
import { getProfessionalBySlug } from "../../_data/get-professional-by-slug"
import BookingWizard from "./booking-wizard"

interface PageProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ servico?: string }>
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const { servico } = await searchParams
  const professional = await getProfessionalBySlug(slug)
  if (!professional) return { title: "Página não encontrada · Vez" }
  const name = professional.businessName || professional.name || "Barbearia"
  const service = professional.services.find((s) => s.id === servico)
  const title = service ? `Agendar ${service.name} com ${name}` : `Agende com ${name}`
  return {
    title,
    description: "Escolha o dia e o horário. Leva menos de um minuto.",
    openGraph: { title, url: `/${slug}` },
    robots: { index: false },
  }
}

export default async function AgendarPage({ params, searchParams }: PageProps) {
  const { slug } = await params
  const { servico } = await searchParams
  if (isDemoSlug(slug)) redirect(`/exemplo/agendar${servico ? `?servico=${servico}` : ""}`)
  return <AgendarView slug={slug} servico={servico} />
}

export async function AgendarView({
  slug,
  servico,
  demo = false,
}: {
  slug: string
  servico?: string
  demo?: boolean
}) {
  const professional = await getProfessionalBySlug(slug)
  if (!professional) {
    if (!demo) redirectIfRenamed(slug, `/agendar${servico ? `?servico=${encodeURIComponent(servico)}` : ""}`)
    notFound()
  }

  const service = servico
    ? await db.service.findFirst({
        where: { id: servico, professionalId: professional.id, active: true },
      })
    : null

  // Sem serviço válido no link, volta para a página do barbeiro (ou do exemplo)
  // em vez de cair no 404.
  if (!service) redirect(demo ? "/exemplo" : `/${slug}`)

  return (
    <BookingWizard
      slug={slug}
      demo={demo}
      professionalId={professional.id}
      professionalName={professional.businessName || professional.name || "o profissional"}
      professionalPhone={professional.phone}
      service={{
        id: service.id,
        name: service.name,
        price: Number(service.price),
        durationMinutes: service.durationMinutes,
      }}
    />
  )
}
