import { randomBytes } from "node:crypto";
import { PrismaClient, Role } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

// Тестовые аккаунты для локальной разработки. Пароль не зашит в код:
// берётся из SEED_PASSWORD, а если его нет — генерируется случайный и печатается один раз.
async function main() {
  const password = process.env.SEED_PASSWORD || randomBytes(9).toString("base64url");
  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.upsert({
    where: { email: "employee@company.com" },
    update: {},
    create: {
      email: "employee@company.com",
      passwordHash,
      fullName: "Тестовый Сотрудник",
      role: Role.EMPLOYEE,
      department: "Продажи",
      position: "Менеджер",
    },
  });

  await prisma.user.upsert({
    where: { email: "hr@company.com" },
    update: {},
    create: {
      email: "hr@company.com",
      passwordHash,
      fullName: "HR Админ",
      role: Role.HR_ADMIN,
      department: "HR",
      position: "HR-менеджер",
    },
  });

  console.log(`Готово: employee@company.com и hr@company.com (если их ещё не было). Пароль у обоих: ${password}`);
  console.log("Не запускайте seed на рабочей базе: настоящим сотрудникам пароли выдаются ссылкой в админке.");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
