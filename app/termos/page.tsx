import type { Metadata } from "next"
import LegalPage, { contactEmail } from "../_components/legal-page"

export const metadata: Metadata = { title: "Termos de uso · Vez" }

export default function TermosPage() {
  const email = contactEmail()
  return (
    <LegalPage title="Termos de uso" updated="17 de dezembro de 2026">
      <p>
        O Vez é uma agenda online para profissionais de beleza, como barbeiros. O profissional
        cria uma página com seus serviços e horários, e os clientes marcam horário por ela.
      </p>
      <h2>Quem usa</h2>
      <ul>
        <li><strong>Profissional:</strong> entra com a conta Google, cadastra serviços, preços e horários, e cuida da própria agenda.</li>
        <li><strong>Cliente:</strong> marca, cancela ou avalia um atendimento pelo link do profissional, sem criar conta.</li>
      </ul>
      <h2>Responsabilidades do profissional</h2>
      <ul>
        <li>Manter preços, horários e dados do negócio corretos.</li>
        <li>Atender os horários marcados ou avisar o cliente quando cancelar ou remarcar.</li>
        <li>Usar os contatos dos clientes só para tratar dos atendimentos.</li>
      </ul>
      <h2>Responsabilidades do cliente</h2>
      <ul>
        <li>Informar nome e WhatsApp verdadeiros.</li>
        <li>Comparecer ou cancelar dentro do prazo mostrado na página do profissional.</li>
      </ul>
      <h2>O que o Vez faz e não faz</h2>
      <ul>
        <li>O Vez organiza a agenda. O serviço é prestado e cobrado pelo profissional, que responde por ele.</li>
        <li>O Vez pode limitar agendamentos repetidos ou automáticos para proteger a agenda dos profissionais.</li>
        <li>Mensagens de WhatsApp dependem do serviço da Meta e podem atrasar ou falhar.</li>
      </ul>
      <h2>Planos e cobrança</h2>
      <p>
        Quando houver planos pagos, preço, forma de cobrança e cancelamento serão mostrados antes da
        contratação. O profissional pode cancelar a qualquer momento.
      </p>
      <h2>Encerramento</h2>
      <p>
        O profissional pode encerrar a conta quando quiser. O Vez pode suspender contas usadas para
        fraude, spam ou em desacordo com estes termos.
      </p>
      <h2>Contato</h2>
      <p>{email ? <>Dúvidas: <a className="underline" href={`mailto:${email}`}>{email}</a>.</> : "Dúvidas: fale com o suporte do Vez."}</p>
    </LegalPage>
  )
}
