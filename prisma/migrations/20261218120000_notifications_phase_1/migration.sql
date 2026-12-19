-- Fase 1: avisos automáticos. Tudo aditivo: o código anterior continua
-- funcionando com estas colunas (opcionais ou com valor padrão).
ALTER TABLE "ReminderLog" ADD COLUMN "kind" TEXT,
ADD COLUMN "recipient" TEXT,
ADD COLUMN "scheduledFor" TIMESTAMP(3),
ADD COLUMN "error" TEXT,
ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 1;

CREATE UNIQUE INDEX "ReminderLog_bookingId_kind_scheduledFor_key" ON "ReminderLog"("bookingId", "kind", "scheduledFor");
CREATE INDEX "ReminderLog_sentAt_idx" ON "ReminderLog"("sentAt");

ALTER TABLE "Booking" ADD COLUMN "clientRescheduleCount" INTEGER NOT NULL DEFAULT 0;
