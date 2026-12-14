// Находит аккаунты с простыми паролями (password123 и подобными).
//   npm run weak-passwords            — только показать список
//   npm run weak-passwords -- --apply — отключить такие пароли и выдать ссылки для нового пароля
// Запускать там, где доступна нужная база (локально с нужным .env или на сервере).
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";
import { createPasswordToken, passwordLink, unusablePasswordHash, TOKEN_TTL_DAYS } from "../src/lib/passwordTokens";

const COMMON = ["password123", "password", "Password123", "12345678", "123456789", "qwerty123", "qwertyui", "admin123", "welcome1", "magssory", "Magssory123"];

async function main() {
  const apply = process.argv.includes("--apply");
  const users = await prisma.user.findMany({ select: { id: true, email: true, fullName: true, role: true, passwordHash: true } });
  let found = 0;

  for (const u of users) {
    const guesses = [...COMMON, u.email.split("@")[0], u.email];
    let weak: string | null = null;
    for (const g of guesses) {
      if (await bcrypt.compare(g, u.passwordHash)) {
        weak = g;
        break;
      }
    }
    if (!weak) continue;
    found++;
    console.log(`Простой пароль: ${u.email} (${u.fullName}, ${u.role})`);
    if (apply) {
      await prisma.user.update({ where: { id: u.id }, data: { passwordHash: await unusablePasswordHash() } });
      const link = passwordLink(await createPasswordToken(u.id));
      console.log(`  пароль отключён. Ссылка на новый (${TOKEN_TTL_DAYS} дн.): ${link}`);
    }
  }

  console.log(found === 0 ? "Простых паролей не найдено." : apply ? `Готово: отключено ${found}.` : `Найдено: ${found}. Чтобы отключить и получить ссылки: npm run weak-passwords -- --apply`);
}

main().finally(() => prisma.$disconnect());
