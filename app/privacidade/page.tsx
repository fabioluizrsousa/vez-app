import type { Metadata } from "next"
import LegalPage, { contactEmail } from "../_components/legal-page"

export const metadata: Metadata = { title: "Política de privacidade · Vez" }

export default function PrivacidadePage() {
  const email = contactEmail()
  return (
    <LegalPage title="Política de privacidade" updated="17 de dezembro de 2026">
      <p>
        Esta política explica quais dados o Vez guarda, por quê e como você pode pedir para ver,
        corrigir ou apagar os seus, conforme a Lei Geral de Proteção de Dados (LGPD).
      </p>
      <h2>Dados do profissional</h2>
      <ul>
        <li>Nome, e-mail e foto da conta Google usada para entrar.</li>
        <li>Nome do negócio, telefone, endereço, logo, serviços, preços e horários que ele cadastra.</li>
      </ul>
      <h2>Dados do cliente</h2>
      <ul>
        <li>Nome e WhatsApp informados ao marcar horário.</li>
        <li>Serviço, data e situação do agendamento, e a avaliação, se ele deixar uma.</li>
      </ul>
      <h2>Para que usamos</h2>
      <ul>
        <li>Mostrar a agenda ao profissional e confirmar, lembrar ou avisar o cliente sobre o atendimento.</li>
        <li>Evitar abuso, como agendamentos falsos em massa.</li>
        <li>Medir, sem identificar pessoas, como a página é usada para melhorar o produto.</li>
      </ul>
      <p>Não vendemos dados e não usamos o WhatsApp do cliente para propaganda do Vez.</p>
      <h2>Com quem compartilhamos</h2>
      <ul>
        <li>O profissional com quem você marcou vê seu nome e WhatsApp.</li>
        <li>Serviços que fazem o Vez funcionar: hospedagem (Vercel), banco de dados (Neon), login (Google) e envio de mensagens (Meta/WhatsApp).</li>
      </ul>
      <h2>Por quanto tempo</h2>
      <p>
        Enquanto a conta do profissional existir. Ao encerrar a conta, os dados dela e dos agendamentos
        são apagados, salvo o que a lei obrigar a guardar.
      </p>
      <h2>Seus direitos</h2>
      <p>
        Você pode pedir acesso, correção ou exclusão dos seus dados.{" "}
        {email ? <>Escreva para <a className="underline" href={`mailto:${email}`}>{email}</a>.</> : "Fale com o suporte do Vez."}
      </p>
    </LegalPage>
  )
}
