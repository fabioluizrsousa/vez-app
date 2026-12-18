import type { Metadata } from "next"
import { notFound } from "next/navigation"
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

  const professional = await getProfessionalBySlug(slug)
  if (!professional) notFound()

  const service = servico
    ? await db.service.findFirst({
        where: { id: servico, professionalId: professional.id, active: true },
      })
    : null

  if (!service) notFound()

  return (
    <BookingWizard
      slug={slug}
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
