-- CreateTable
CREATE TABLE "SagaInstance" (
    "id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "context" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "SagaInstance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SagaStep" (
    "id" UUID NOT NULL,
    "sagaId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "payload" JSONB,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "compensation" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "SagaStep_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SagaInstance_status_idx" ON "SagaInstance"("status");

-- CreateIndex
CREATE INDEX "SagaInstance_status_updatedAt_idx" ON "SagaInstance"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "SagaStep_status_idx" ON "SagaStep"("status");

-- CreateIndex
CREATE INDEX "SagaStep_sagaId_status_idx" ON "SagaStep"("sagaId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "SagaStep_sagaId_name_key" ON "SagaStep"("sagaId", "name");

-- AddForeignKey
ALTER TABLE "SagaStep" ADD CONSTRAINT "SagaStep_sagaId_fkey" FOREIGN KEY ("sagaId") REFERENCES "SagaInstance"("id") ON DELETE CASCADE ON UPDATE CASCADE;
