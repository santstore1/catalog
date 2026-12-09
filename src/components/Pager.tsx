"use client";

import { useTranslations } from "next-intl";
import {
  Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious,
} from "@/components/ui/pagination";

/** Номера страниц под каталогом: 1 … 4 5 6 … 12. Одна страница — ничего не показываем. */
export default function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (n: number) => void }) {
  const t = useTranslations();
  if (pages < 2) return null;
  const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const go = (n: number) => (e: React.MouseEvent) => { e.preventDefault(); if (n !== page && n >= 1 && n <= pages) onPage(n); };
  return (
    <Pagination className="pager">
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious href="#" text={t("prev")} onClick={go(page - 1)} aria-disabled={page === 1} className={page === 1 ? "pointer-events-none opacity-40" : ""} />
        </PaginationItem>
        {nums.map((n, i) => (
          <PaginationItem key={n} className="flex items-center">
            {i > 0 && n - nums[i - 1] > 1 && <PaginationEllipsis className="inline-flex" />}
            <PaginationLink href="#" isActive={n === page} onClick={go(n)}>{n}</PaginationLink>
          </PaginationItem>
        ))}
        <PaginationItem>
          <PaginationNext href="#" text={t("next")} onClick={go(page + 1)} aria-disabled={page === pages} className={page === pages ? "pointer-events-none opacity-40" : ""} />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
