// Разрешает браузеру загружать видео прямо в хранилище S3 (настройка CORS бакета). Достаточно запустить один раз:
//   npm run s3-cors
// Адреса портала берутся из NEXTAUTH_URL и PORTAL_URL, плюс localhost для разработки.
import { PutBucketCorsCommand, GetBucketCorsCommand } from "@aws-sdk/client-s3";
import { s3, s3Bucket } from "../src/lib/s3";

async function main() {
  const missing = ["S3_BUCKET", "S3_ENDPOINT", "S3_ACCESS_KEY", "S3_SECRET_KEY"].filter((k) => !process.env[k]);
  if (missing.length) {
    console.error(`В .env не заданы: ${missing.join(", ")}. Скопируйте их из переменных приложения в Timeweb и запустите снова.`);
    process.exit(1);
  }
  const origins = Array.from(
    new Set(
      [process.env.NEXTAUTH_URL, process.env.PORTAL_URL, "http://localhost:3000"]
        .filter((v): v is string => Boolean(v))
        .map((v) => new URL(v).origin)
    )
  );
  await s3().send(
    new PutBucketCorsCommand({
      Bucket: s3Bucket(),
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: origins,
            AllowedMethods: ["PUT", "GET", "HEAD"],
            AllowedHeaders: ["*"],
            ExposeHeaders: ["ETag", "Content-Length", "Content-Range", "Accept-Ranges"],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    })
  );
  const check = await s3().send(new GetBucketCorsCommand({ Bucket: s3Bucket() }));
  console.log("Готово. Разрешённые адреса:", check.CORSRules?.[0]?.AllowedOrigins?.join(", "));
}

main().catch((e) => {
  console.error("Не удалось настроить CORS:", e?.message ?? e);
  process.exit(1);
});
