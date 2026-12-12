-- CreateTable
CREATE TABLE "role_audit" (
    "id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_audit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "role_audit_created_at_idx" ON "role_audit"("created_at");

-- CreateIndex
CREATE INDEX "role_audit_target_type_target_id_idx" ON "role_audit"("target_type", "target_id");
