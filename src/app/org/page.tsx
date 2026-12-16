"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useGetOrgPeopleQuery, useGetDepartmentsQuery } from "@/store/api";
import { PageShell } from "@/components/PageShell";
import { OrgChart } from "@/components/OrgChart";

function OrgContent() {
  const personId = useSearchParams().get("person");
  const { data: people, isLoading } = useGetOrgPeopleQuery(undefined, { refetchOnMountOrArgChange: true });
  const { data: departments } = useGetDepartmentsQuery();

  if (isLoading) return <p className="text-s">Загрузка...</p>;

  return (
    <PageShell title="Оргструктура" wide>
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
