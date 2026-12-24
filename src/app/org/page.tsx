"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useGetOrgPeopleQuery, useGetDepartmentsQuery, useGetOrgDocumentsQuery } from "@/store/api";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import styles from "./org.module.css";
import { PageShell } from "@/components/PageShell";
import { OrgChart } from "@/components/OrgChart";

function OrgContent() {
  const personId = useSearchParams().get("person");
  const { data: people, isLoading } = useGetOrgPeopleQuery(undefined, { refetchOnMountOrArgChange: true });
  const { data: departments } = useGetDepartmentsQuery();
  const { data: docs } = useGetOrgDocumentsQuery();
  const files = (docs ?? []).filter((d) => d.fileUrl);

  if (isLoading) return <p className="text-s">Загрузка...</p>;

  return (
    <PageShell title="Оргструктура" wide>
      {/* Готовые схемы и документы оргструктуры, которые загрузил HR */}
      {files.length > 0 && (
        <div className={styles.files}>
          {files.map((d) => (
            <a key={d.id} href={d.fileUrl ?? "#"} target="_blank" rel="noopener noreferrer" className={styles.file} title={d.fileName ?? d.title}>
              <FileTypeIcon name={d.fileName ?? "file.pdf"} />
              <span className={styles.fileBody}>
                <span className={styles.fileTitle}>{d.title}</span>
                {d.description && <span className={styles.fileDesc}>{d.description}</span>}
              </span>
              <span className={styles.open}>Открыть</span>
            </a>
          ))}
        </div>
      )}
      <OrgChart people={people ?? []} departments={departments ?? []} initialPersonId={personId} />
    </PageShell>
  );
}

export default function OrgPage() {
  return (
    <Suspense fallback={null}>
      <OrgContent />
    </Suspense>
  );
}
