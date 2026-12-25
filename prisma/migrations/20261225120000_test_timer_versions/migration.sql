-- Таймер теста и версии вопросов: тест можно менять после попыток, старые попытки и отчёты не искажаются

-- Тест: ограничение по времени (минуты, пусто = без таймера) и номер версии вопросов
ALTER TABLE "Test" ADD COLUMN "timeLimitMinutes" INTEGER;
ALTER TABLE "Test" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

-- Попытка: на какой версии теста сделана, когда начата, вышло ли время
ALTER TABLE "TestAttempt" ADD COLUMN "testVersion" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "TestAttempt" ADD COLUMN "startedAt" TIMESTAMP(3);
ALTER TABLE "TestAttempt" ADD COLUMN "timedOut" BOOLEAN NOT NULL DEFAULT false;

-- Ответ хранит копию вопроса и вариантов на момент ответа: вопрос можно изменить или удалить, ответ останется понятным
ALTER TABLE "TestAnswer" ADD COLUMN "questionText" TEXT NOT NULL DEFAULT '';
ALTER TABLE "TestAnswer" ADD COLUMN "questionKind" "QuestionKind";
ALTER TABLE "TestAnswer" ADD COLUMN "questionOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "TestAnswer" ADD COLUMN "optionsSnapshot" JSONB;

UPDATE "TestAnswer" a
SET "questionText" = q."text",
    "questionKind" = q."kind",
    "questionOrder" = q."order",
    "optionsSnapshot" = (
      SELECT COALESCE(jsonb_agg(jsonb_build_object('id', o."id", 'text', o."text", 'isCorrect', o."isCorrect") ORDER BY o."order"), '[]'::jsonb)
      FROM "TestOption" o WHERE o."questionId" = q."id"
    )
FROM "TestQuestion" q
WHERE q."id" = a."questionId";

-- Удаление вопроса больше не удаляет ответы: ссылка просто обнуляется
ALTER TABLE "TestAnswer" DROP CONSTRAINT "TestAnswer_questionId_fkey";
ALTER TABLE "TestAnswer" ALTER COLUMN "questionId" DROP NOT NULL;
ALTER TABLE "TestAnswer" ADD CONSTRAINT "TestAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "TestQuestion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Начатая попытка теста с таймером: время идёт с момента старта, перезагрузка страницы его не сбрасывает
CREATE TABLE "TestStart" (
    "id" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TestStart_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TestStart_testId_userId_key" ON "TestStart"("testId", "userId");
ALTER TABLE "TestStart" ADD CONSTRAINT "TestStart_testId_fkey" FOREIGN KEY ("testId") REFERENCES "Test"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TestStart" ADD CONSTRAINT "TestStart_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
