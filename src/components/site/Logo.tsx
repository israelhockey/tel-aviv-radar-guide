import { useId } from "react";
import { Link } from "react-router-dom";

// The sunset skyline: Tel Aviv's towers (the three Azrieli towers, the Shalom tower, a spire)
// against the sun setting into the sea. The skyline takes the text colour, so it works on light
// and dark pages; the sun stays yellow and the sea blue.
const SKY = "M0 80V62h10v-6h8v6h6V50h9v30M28 80V44h10v36M44 80V22a8 8 0 0 1 16 0v58M64 80V14l18 10v56M86 80V20h16v60M108 80V40h12v40M124 80V10h4V2h2v8h4v70M138 80V48h10v32M152 80V58h8v-8h8v30M172 80V64h12v16M188 80V54h12v26";

export const LogoMark = ({ className = "h-8 w-auto", sea = "#0057ff" }: { className?: string; sea?: string }) => {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 200 140" className={className} aria-hidden="true" focusable="false">
      <defs><clipPath id={`sun-${id}`}><rect width="200" height="100" /></clipPath></defs>
      <g clipPath={`url(#sun-${id})`}><circle cx="128" cy="100" r="46" fill="#ffcb05" /></g>
      <g transform="translate(0 20)"><path d={SKY} fill="currentColor" /></g>
      <rect x="0" y="99" width="200" height="3" fill="currentColor" />
      {[108, 118, 128].map((y) => (
        <path key={y} d={`M0 ${y} q12 -5 25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0`} fill="none" stroke={sea} strokeWidth="4" strokeLinecap="round" />
      ))}
    </svg>
  );
};

export const Logo = ({ className = "", tone = "auto", header = false }: { className?: string; tone?: "auto" | "dark"; header?: boolean }) => (
  <Link to="/" dir="ltr" aria-label="Tel Aviv Near Me home" className={`inline-flex shrink-0 items-center gap-2 sm:gap-2.5 ${tone === "dark" ? "text-white" : "text-foreground"} ${className}`}>
    <LogoMark className="h-7 sm:h-9 w-auto shrink-0" sea={tone === "dark" ? "#ffcb05" : "#0057ff"} />
    <span className={`whitespace-nowrap uppercase leading-[0.86] text-[19px] sm:text-[24px] ${header ? "lg:hidden xl:inline" : ""}`} style={{ fontFamily: "'Big Shoulders Display', 'Archivo', sans-serif", fontWeight: 900, letterSpacing: "0.01em" }}>
      Tel Aviv <span className={tone === "dark" ? "text-[#ffcb05]" : "text-[#0057ff] dark:text-[#ffcb05]"}>Near Me</span>
    </span>
  </Link>
);
