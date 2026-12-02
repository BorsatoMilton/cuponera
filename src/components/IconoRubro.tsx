import { trazosRubro } from "@/lib/iconos";

export default function IconoRubro({
  icono,
  tam = 16,
  className,
}: {
  icono: string;
  tam?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      width={tam}
      height={tam}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{ flex: "none" }}
      dangerouslySetInnerHTML={{ __html: trazosRubro(icono) }}
    />
  );
}
