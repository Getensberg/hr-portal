-- База знаний: раздел «Дополнительная информация» (фото, видео и файлы для изучения)
ALTER TYPE "ContentType" ADD VALUE 'EXTRA_MATERIAL';

-- Видео материала: ссылка (YouTube, Rutube, VK) или загруженный в портал файл
ALTER TABLE "ContentItem" ADD COLUMN "videoUrl" TEXT;
