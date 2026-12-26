// Endereço curto do .ics para o botão "Adicionar ao calendário" do WhatsApp.
// A Meta só aceita a variável no fim do endereço do botão
// (https://vez-app.vercel.app/calendario/{{1}}), e o endereço antigo termina
// em /calendar. Mesmo conteúdo de /api/bookings/[bookingId]/calendar.
export { GET } from "../../api/bookings/[bookingId]/calendar/route"
