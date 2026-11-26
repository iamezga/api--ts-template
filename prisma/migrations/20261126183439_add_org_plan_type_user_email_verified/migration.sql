-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "organizationType" TEXT,
ADD COLUMN     "planType" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "emailVerifiedAt" TIMESTAMPTZ(6);
