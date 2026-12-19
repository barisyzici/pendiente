// Çizimler: askı, menü simgeleri. Hepsi elle yazılmış SVG, dışarıdan görsel yüklenmez.
import type { ReactNode } from "react";
import { t } from "./i18n.ts";

const WALL_SHADOW = "#5c0b25";

function Bag({ stripe }: { stripe?: boolean }) {
  return (
    <>
      <path d="M22 78h64v94H22z" fill={WALL_SHADOW} transform="translate(6 4)" />
      <path d="M36 88c-4-26 2-42 15-43 15-1 19 17 16 43z" fill="#c8782a" />
      <path d="m41 64 16-7m-17 18 21-9" stroke="#f3cf93" strokeWidth="4" strokeLinecap="round" />
      <path d="M50 36c-16 8-22 24-22 42m22-42c16 8 22 24 22 42" fill="none" stroke="#f6e3c4" strokeWidth="3" />
      <path d="m18 80 8-5 8 5 8-5 8 5 8-5 8 5 8-5 8 5v88H18z" fill={stripe ? "#fff" : "#ecc894"} />
      {stripe && <path d="M30 79h9v89h-9zm20 0h9v89h-9z" fill="#f7b733" />}
      <path d="m66 80 8-5 8 5v88H66z" fill={stripe ? "#e6dadd" : "#d7a968"} />
    </>
  );
}
function Simit() {
  return (
    <>
      <circle cx="56" cy="83" r="31" fill="none" stroke={WALL_SHADOW} strokeWidth="18" />
      <circle cx="50" cy="77" r="31" fill="none" stroke="#b9661f" strokeWidth="18" />
      <circle cx="49" cy="75" r="32" fill="none" stroke="#dc9240" strokeWidth="8" />
      <circle cx="50" cy="77" r="31" fill="none" stroke="#fbe6bd" strokeWidth="3.5" strokeLinecap="round" strokeDasharray=".1 11" />
      <circle cx="50" cy="77" r="36" fill="none" stroke="#fbe6bd" strokeWidth="3" strokeLinecap="round" strokeDasharray=".1 14" />
    </>
  );
}
/** Kulpundan asılı emaye kupa: ağzı sağa bakar. */
function Cup() {
  return (
    <>
      <path d="M24 72h54v62H24a10 10 0 0 1-10-10V82a10 10 0 0 1 10-10z" fill={WALL_SHADOW} transform="translate(8 7)" />
      <path d="M34 76V58a11 11 0 0 1 11-11h10a11 11 0 0 1 11 11v18" fill="none" stroke="#fff" strokeWidth="8" />
      <path d="M24 72h54v62H24a10 10 0 0 1-10-10V82a10 10 0 0 1 10-10z" fill="#fff" />
      <path d="M14 112h64v22H24a10 10 0 0 1-10-10z" fill="#e6dadd" />
      <path d="M30 72h9v62h-9z" fill="#f7b733" />
      <ellipse cx="78" cy="103" rx="13" ry="31" fill="#f7b733" />
      <ellipse cx="79" cy="103" rx="9" ry="26" fill="#4a2412" />
    </>
  );
}
const ITEMS: ReactNode[] = [<Bag />, <Simit />, <Cup />, <Bag stripe />, <Simit />];

/** Askı: `slots` çengelden `count` kadarı doludur. Telefonda en çok beş çengel görünür. */
export function Rail({ count, slots = 5 }: { count: number; slots?: number }) {
  return (
    <div className="rail" role="img" aria-label={t("Askıda {n} öğün", { n: count })}>
      {Array.from({ length: slots }, (_, i) => (
        <svg key={i} viewBox="0 0 100 180" aria-hidden="true">
          <path d="M0 16h101v8H0z" fill={WALL_SHADOW} />
          <path d="M0 6h101v11H0z" fill="#f7b733" />
          <path d="M0 6h101v3H0z" fill="#ffdc8f" />
          {i < count && <g className="hung">{ITEMS[i % ITEMS.length]}</g>}
          <path d="M50 15v20a8 8 0 1 0 14 5" fill="none" stroke="#ffdc8f" strokeWidth="4.5" strokeLinecap="round" />
        </svg>
      ))}
    </div>
  );
}

const icon = (d: string) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
export const GiveIcon = () => icon("M3 3h18M12 3v3M7 10h10l1 11H6zM9 10V9a3 3 0 0 1 6 0v1");
export const TakeIcon = () => icon("M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7M17 14c-2 0-3-2-3-5s1-6 3-6z");
export const TillIcon = () => icon("M4 9h16l1 12H3zM8 9V3h8v6M8 13h.01M12 13h.01M16 13h.01M8 17h8");
export const CheckIcon = () => icon("m5 12.5 4.5 4.5L19 7.5");
export const ScanIcon = () => icon("M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16");

export const Logo = () => (
  <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M2 5h28" stroke="#f7b733" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M16 5v5" stroke="#ffdc8f" strokeWidth="2.5" />
    <path d="m7 12 3-2 3 2 3-2 3 2 3-2 3 2v17H7z" fill="#fff" />
    <path d="M12 17h8M12 21h8" stroke="#7b1132" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
