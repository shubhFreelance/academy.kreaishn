import Link from "next/link";

export function BrandMark() {
  return (
    <Link href="/" className="group inline-flex items-center gap-1.5 text-[15px] font-medium tracking-tight text-fg">
      <span aria-hidden className="font-light text-accent-2 transition group-hover:text-fg">
        &lt;/
      </span>
      Kreaishn<span className="font-light text-muted">Academy</span>
    </Link>
  );
}
