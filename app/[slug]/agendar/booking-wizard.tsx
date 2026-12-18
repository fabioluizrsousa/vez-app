"use client"

import { useEffect, useMemo, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { addDays, format, isSameDay, startOfDay } from "date-fns"
import { ptBR } from "date-fns/locale"
import DemoBanner from "../../_components/demo-banner"
import { ChevronLeftIcon } from "lucide-react"
import {
  getDaysAvailability,
  getSlotsForDate,
} from "../../_actions/get-available-slots"
import type { DayAvailability } from "../../_lib/get-slots-for-date"
import { createBooking } from "../../_actions/create-booking"
import { formatBRL, formatDuration } from "../../_lib/format"
import { toLocalISO } from "../../_lib/datetime"
import { cn } from "../../_lib/utils"
import {
  formatWhatsAppBR,
  isValidWhatsAppBR,
  toWhatsAppE164BR,
} from "../../_lib/phone"
import { Button } from "../../_components/ui/button"

interface Service {
  id: string
  name: string
  price: number
  durationMinutes: number
}

interface BookingWizardProps {
  slug: string
  professionalId: string
  professionalName: string
  /** WhatsApp do profissional, para o caso de não haver vaga ou bater o limite */
  professionalPhone: string | null
  service: Service
  /** A20: em /exemplo o fluxo vai até o fim sem gravar nem enviar nada. */
  demo?: boolean
}

const NEXT_DAYS = 14

function whatsAppLink(phone: string | null, text: string) {
  const e164 = phone ? toWhatsAppE164BR(phone) : null
  return e164 ? `https://wa.me/${e164.slice(1)}?text=${encodeURIComponent(text)}` : null
}

export default function BookingWizard({
  slug,
  professionalId,
  professionalName,
  professionalPhone,
  service,
  demo = false,
}: BookingWizardProps) {
  const router = useRouter()
  const basePath = demo ? "/exemplo" : `/${slug}`
  const [isPending, startTransition] = useTransition()

  const [step, setStep] = useState<1 | 2>(1)
  const [daysInfo, setDaysInfo] = useState<DayAvailability[] | null>(null)
  const [daysError, setDaysError] = useState(false)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedTime, setSelectedTime] = useState<string | null>(null)
  const [slots, setSlots] = useState<string[]>([])
  const [loadingSlots, setLoadingSlots] = useState(true)
  const [slotsError, setSlotsError] = useState(false)
  const latestRequest = useRef(0)

  // R01: no exemplo os campos já vêm preenchidos para a demonstração fluir.
  const [clientName, setClientName] = useState(demo ? "Cliente do exemplo" : "")
  const [clientPhone, setClientPhone] = useState(demo ? "(27) 99999-0000" : "")
  const [website, setWebsite] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [errorCode, setErrorCode] = useState<string | null>(null)

  const phoneIsValid = isValidWhatsAppBR(clientPhone)
  const contactLink = whatsAppLink(
    professionalPhone,
    `Olá! Quero agendar ${service.name}.`,
  )

  const days = useMemo(
    () => Array.from({ length: NEXT_DAYS }, (_, i) => startOfDay(addDays(new Date(), i))),
    [],
  )

  const statusOf = (day: Date) =>
    daysInfo?.find((d) => d.dateISO === toLocalISO(day))?.status ?? "open"

  function selectDate(date: Date) {
    const requestId = ++latestRequest.current
    setSelectedDate(date)
    setSelectedTime(null)
    setLoadingSlots(true)
    setSlotsError(false)
    startTransition(async () => {
      try {
        const result = await getSlotsForDate(
          professionalId,
          service.id,
          toLocalISO(date),
        )
        // Descarta resposta de um dia que já não está selecionado.
        if (requestId !== latestRequest.current) return
        setSlots(result)
      } catch {
        if (requestId !== latestRequest.current) return
        setSlots([])
        setSlotsError(true)
      } finally {
        if (requestId === latestRequest.current) setLoadingSlots(false)
      }
    })
  }

  function loadDays() {
    setDaysError(false)
    startTransition(async () => {
      try {
        const info = await getDaysAvailability(
          professionalId,
          service.id,
          toLocalISO(days[0]),
          NEXT_DAYS,
        )
        setDaysInfo(info)
        const first = info.find((d) => d.status === "open")
        if (first) {
          selectDate(new Date(first.dateISO))
        } else {
          setLoadingSlots(false)
        }
      } catch {
        setDaysError(true)
        setLoadingSlots(false)
      }
    })
  }

  useEffect(() => {
    loadDays()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Foco no título do passo ao trocar de passo (leitor de tela e teclado).
  const stepHeading = useRef<HTMLHeadingElement>(null)
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    stepHeading.current?.focus()
  }, [step])

  function handleConfirm() {
    if (!selectedTime || !selectedDate) return
    if (!phoneIsValid) {
      setError("Informe um WhatsApp válido com DDD.")
      return
    }
    setError(null)
    setErrorCode(null)

    const [h, m] = selectedTime.split(":").map(Number)
    const dateISO = toLocalISO(
      new Date(
        selectedDate.getFullYear(),
        selectedDate.getMonth(),
        selectedDate.getDate(),
        h,
        m,
      ),
    )

    if (demo) {
      const quando = format(
        new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate()),
        "EEEE, d 'de' MMMM",
        { locale: ptBR },
      )
      router.push(
        `/exemplo/sucesso?servico=${encodeURIComponent(service.name)}&quando=${encodeURIComponent(`${quando} às ${selectedTime}`)}`,
      )
      return
    }

    startTransition(async () => {
      const result = await createBooking({
        professionalId,
        serviceId: service.id,
        dateISO,
        clientName,
        clientPhone,
        website,
      })

      if (!result.ok) {
        if ("code" in result && result.code === "TAKEN") {
          // O horário foi preenchido por outra pessoa: volta ao passo 1 com a
          // lista atualizada, mantendo nome e WhatsApp já digitados.
          setStep(1)
          loadDays()
        }
        setError(result.error)
        setErrorCode("code" in result ? (result.code ?? null) : null)
        return
      }

      router.push(`/${slug}/sucesso/${result.bookingId}`)
    })
  }

  const noDaysAvailable =
    daysInfo !== null && !daysInfo.some((d) => d.status === "open")

  return (
    <div className="mx-auto min-h-screen max-w-md bg-background">
      {demo && <DemoBanner />}
      <header className="border-border flex items-center gap-2 border-b px-2 py-2">
        <button
          type="button"
          onClick={() => (step === 2 ? setStep(1) : router.push(basePath))}
          className="text-muted-foreground hover:text-foreground inline-flex h-11 w-11 items-center justify-center rounded-md"
          aria-label={step === 2 ? "Voltar para dia e horário" : `Voltar para ${professionalName}`}
        >
          <ChevronLeftIcon className="h-5 w-5" />
        </button>
        <span className="text-sm font-semibold">
          {service.name} · {professionalName}
        </span>
      </header>

      {step === 1 && (
        <div className="pb-28">
          <h2
            ref={stepHeading}
            tabIndex={-1}
            className="px-4 pt-4 font-sans text-base font-semibold normal-case tracking-normal"
          >
            Passo 1 de 2: escolha dia e horário
          </h2>

          {error && (
            <p role="alert" className="text-destructive mx-4 mt-3 text-sm">
              {error}
            </p>
          )}

          {daysError && (
            <div role="alert" className="mx-4 mt-3 text-sm">
              <p>Não foi possível carregar os dias.</p>
              <Button variant="outline" className="mt-2" onClick={loadDays}>
                Tentar de novo
              </Button>
            </div>
          )}

          <p className="text-muted-foreground px-4 pt-3 pb-2 text-sm" aria-live="polite">
            {selectedDate
              ? format(selectedDate, "EEEE, d 'de' MMMM", { locale: ptBR })
              : daysInfo === null && !daysError
                ? "Carregando dias…"
                : ""}
          </p>

          <div
            role="group"
            aria-label="Dias disponíveis"
            className="flex gap-2 overflow-x-auto px-4 pt-1 pb-4"
          >
            {days.map((day) => {
              const status = statusOf(day)
              const unavailable = daysInfo !== null && status !== "open"
              const active = selectedDate !== null && isSameDay(day, selectedDate)
              const fullLabel = format(day, "EEEE, d 'de' MMMM", { locale: ptBR })
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  disabled={unavailable || daysInfo === null}
                  aria-pressed={active}
                  aria-label={
                    status === "closed" && daysInfo
                      ? `${fullLabel}, fechado`
                      : status === "full" && daysInfo
                        ? `${fullLabel}, sem horários`
                        : fullLabel
                  }
                  onClick={() => {
                    setError(null)
                    selectDate(day)
                  }}
                  className={cn(
                    "flex min-h-[60px] w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border py-2 font-mono text-xs",
                    active
                      ? "bg-foreground text-background border-foreground"
                      : unavailable
                        ? "bg-secondary text-muted-foreground border-transparent"
                        : "border-[var(--vz-controle-borda)] text-foreground bg-background",
                  )}
                >
                  <span className="text-[11px]">
                    {format(day, "EEE", { locale: ptBR }).replace(".", "")}
                  </span>
                  <span className="text-sm font-semibold">{format(day, "d")}</span>
                  {unavailable && (
                    <span aria-hidden className="text-[10px] leading-none">
                      {status === "closed" ? "fechado" : "cheio"}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {noDaysAvailable ? (
            <div className="mx-4 rounded-lg border border-[var(--vz-controle-borda)] p-4 text-sm">
              <p className="font-semibold">Sem horários nas próximas 2 semanas.</p>
              <p className="text-muted-foreground mt-1">
                A agenda de {professionalName} está cheia ou fechada até lá.
              </p>
              {contactLink && (
                <a
                  href={contactLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex min-h-11 items-center rounded-md border border-[var(--vz-controle-borda)] px-4 text-sm font-semibold"
                >
                  Falar com {professionalName} no WhatsApp
                  <span className="sr-only"> (abre o WhatsApp)</span>
                </a>
              )}
            </div>
          ) : (
            <>
              <p className="text-muted-foreground px-4 pt-2 pb-2 text-sm">Horários livres</p>

              <div
                role="group"
                aria-label="Horários livres"
                aria-busy={loadingSlots}
                className="flex flex-wrap gap-2 px-4 pb-4"
              >
                {loadingSlots && (
                  <p className="text-muted-foreground text-sm" aria-live="polite">
                    Carregando horários…
                  </p>
                )}
                {!loadingSlots && slotsError && (
                  <div role="alert" className="text-sm">
                    <p>Não foi possível carregar os horários.</p>
                    {selectedDate && (
                      <Button
                        variant="outline"
                        className="mt-2"
                        onClick={() => selectDate(selectedDate)}
                      >
                        Tentar de novo
                      </Button>
                    )}
                  </div>
                )}
                {!loadingSlots && !slotsError && slots.length === 0 && selectedDate && (
                  <p className="text-muted-foreground text-sm" role="status">
                    Os horários deste dia acabaram de ser preenchidos. Escolha outro dia.
                  </p>
                )}
                {!loadingSlots &&
                  slots.map((time) => (
                    <button
                      key={time}
                      type="button"
                      aria-pressed={selectedTime === time}
                      onClick={() => setSelectedTime(time)}
                      className={cn(
                        "min-h-11 rounded-full border px-4 font-mono text-sm",
                        selectedTime === time
                          ? "bg-foreground text-background border-foreground"
                          : "border-[var(--vz-controle-borda)]",
                      )}
                    >
                      {time}
                    </button>
                  ))}
              </div>
            </>
          )}

          <div className="border-border fixed bottom-0 left-1/2 w-full max-w-md -translate-x-1/2 border-t bg-background px-4 py-4">
            <Button
              className="h-11 w-full"
              size="lg"
              disabled={!selectedTime}
              onClick={() => {
                setError(null)
                setStep(2)
              }}
            >
              Continuar
            </Button>
          </div>
        </div>
      )}

      {step === 2 && selectedDate && (
        <div className="px-4 pt-4 pb-28">
          <h2
            ref={stepHeading}
            tabIndex={-1}
            className="mb-4 font-sans text-base font-semibold normal-case tracking-normal"
          >
            Passo 2 de 2: seus dados
          </h2>
          {/* Campo isca (A06): escondido de pessoas e de leitores de tela. */}
          <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label>
              Site
              <input
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </label>
          </div>
          <label className="mb-4 block">
            <span className="text-muted-foreground mb-1.5 block font-mono text-[10.5px] tracking-wide uppercase">
              Seu nome
            </span>
            <input
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Como podemos te chamar"
              autoComplete="name"
              maxLength={60}
              className="bg-background w-full rounded-lg border border-[var(--vz-controle-borda)] px-3 py-2.5 text-base"
            />
          </label>

          <label className="mb-5 block">
            <span className="text-muted-foreground mb-1.5 block font-mono text-[10.5px] tracking-wide uppercase">
              WhatsApp
            </span>
            <input
              value={clientPhone}
              onChange={(e) => {
                setClientPhone(formatWhatsAppBR(e.target.value))
                if (error === "Informe um WhatsApp válido com DDD.") setError(null)
              }}
              inputMode="tel"
              autoComplete="tel"
              maxLength={15}
              placeholder="(27) 99999-0000"
              aria-invalid={clientPhone.length > 0 && !phoneIsValid}
              className={cn(
                "bg-background w-full rounded-lg border px-3 py-2.5 text-base",
                clientPhone.length > 0 && !phoneIsValid
                  ? "border-destructive"
                  : "border-[var(--vz-controle-borda)]",
              )}
            />
            {clientPhone.length > 0 && !phoneIsValid && (
              <span className="text-destructive mt-1.5 block text-xs">
                Informe um celular válido com DDD, por exemplo (27) 99999-0000.
              </span>
            )}
          </label>

          <p className="text-muted-foreground mb-2 font-mono text-[10.5px] tracking-wide uppercase">
            Resumo
          </p>
          <div className="bg-secondary mb-4 flex flex-col gap-1.5 rounded-lg px-3.5 py-3 text-sm">
            <div className="flex justify-between">
              <span>{service.name}</span>
              <span className="font-mono">{formatBRL(service.price)}</span>
            </div>
            <div className="flex justify-between">
              <span>
                {format(selectedDate, "EEE, d 'de' MMM.", { locale: ptBR })}
              </span>
              <span className="font-mono">{selectedTime}</span>
            </div>
            <div className="text-muted-foreground flex justify-between text-xs">
              <span>Duração</span>
              <span>{formatDuration(service.durationMinutes)}</span>
            </div>
          </div>

          {error && (
            <div role="alert" className="mb-3 text-sm">
              <p className="text-destructive">{error}</p>
              {(errorCode === "LIMIT" || errorCode === "BUSY") && contactLink && (
                <a
                  href={contactLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex min-h-11 items-center rounded-md border border-[var(--vz-controle-borda)] px-4 font-semibold"
                >
                  Falar com {professionalName} no WhatsApp
                  <span className="sr-only"> (abre o WhatsApp)</span>
                </a>
              )}
            </div>
          )}

          <div className="border-border fixed bottom-0 left-1/2 w-full max-w-md -translate-x-1/2 border-t bg-background px-4 py-4">
            <Button
              className="h-11 w-full"
              size="lg"
              disabled={isPending || clientName.trim().length < 2 || !phoneIsValid}
              onClick={handleConfirm}
            >
              {isPending ? "Confirmando…" : "Confirmar Agendamento"}
            </Button>
            <p className="text-muted-foreground mt-2 text-center text-xs">
              Seu nome e WhatsApp vão só para o profissional.{" "}
              <a href="/privacidade" target="_blank" rel="noopener" className="underline underline-offset-2">
                Privacidade
              </a>
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
