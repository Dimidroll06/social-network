-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id","role_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed system roles
INSERT INTO "roles" ("id", "code", "name", "description", "is_system", "created_at", "updated_at")
VALUES
    ('019a8f5c-0000-7000-8000-000000000101', 'user', 'User', 'Default role for registered users', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('019a8f5c-0000-7000-8000-000000000102', 'admin', 'Administrator', 'Full access to the platform', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Seed permissions
INSERT INTO "permissions" ("id", "code", "description", "created_at", "updated_at")
VALUES
    ('019a8f5c-0000-7000-8000-000000000201', 'auth:change-password', 'Change own password', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('019a8f5c-0000-7000-8000-000000000202', 'profile:read', 'Read profiles', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('019a8f5c-0000-7000-8000-000000000203', 'profile:write', 'Edit own profile', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('019a8f5c-0000-7000-8000-000000000204', 'post:read', 'Read posts and feeds', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('019a8f5c-0000-7000-8000-000000000205', 'post:create', 'Create posts', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('019a8f5c-0000-7000-8000-000000000206', 'post:update', 'Edit own posts', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('019a8f5c-0000-7000-8000-000000000207', 'post:delete', 'Delete own posts', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('019a8f5c-0000-7000-8000-000000000208', 'post:like', 'Like and unlike posts', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('019a8f5c-0000-7000-8000-000000000209', 'admin:manage', 'Manage platform resources', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Grant permissions to the default user role
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT roles.id, permissions.id
FROM "roles"
CROSS JOIN "permissions"
WHERE roles.code = 'user'
  AND permissions.code IN (
    'auth:change-password',
    'profile:read',
    'profile:write',
    'post:read',
    'post:create',
    'post:update',
    'post:delete',
    'post:like'
  );

-- Grant every permission to the admin role
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT roles.id, permissions.id
FROM "roles"
CROSS JOIN "permissions"
WHERE roles.code = 'admin';
