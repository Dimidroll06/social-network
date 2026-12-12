-- CreateExtension
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "Audience" AS ENUM ('everyone', 'friends', 'nobody');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "bio_visibility" "Audience" NOT NULL DEFAULT 'everyone',
ADD COLUMN     "birthday_visibility" "Audience" NOT NULL DEFAULT 'friends',
ADD COLUMN     "display_name_visibility" "Audience" NOT NULL DEFAULT 'everyone',
ADD COLUMN     "follow_lists_visibility" "Audience" NOT NULL DEFAULT 'everyone',
ADD COLUMN     "is_private" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "users_username_lower_trgm_idx" ON "users" USING GIN ("username_lower" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "users_display_name_trgm_idx" ON "users" USING GIN ("display_name" gin_trgm_ops);
