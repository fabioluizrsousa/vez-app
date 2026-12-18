-- Fase 0 (A14 + quem cancelou). Só adiciona colunas: o código antigo continua funcionando.
CREATE TYPE "CancelActor" AS ENUM ('CLIENT', 'PROFESSIONAL');

ALTER TABLE "Booking" ADD COLUMN "durationMinutes" INTEGER;
ALTER TABLE "Booking" ADD COLUMN "price" DECIMAL(10,2);
ALTER TABLE "Booking" ADD COLUMN "canceledBy" "CancelActor";
ALTER TABLE "Booking" ADD COLUMN "clientNotifiedAt" TIMESTAMP(3);

-- Copia preço e duração atuais do serviço para os agendamentos existentes.
UPDATE "Booking" b
SET "durationMinutes" = s."durationMinutes", "price" = s."price"
FROM "Service" s
WHERE b."serviceId" = s."id";
-- Continuam opcionais de propósito: o código antigo, ainda no ar enquanto
-- esta migração roda, cria agendamentos sem essas colunas.
