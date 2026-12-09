import Image from "next/image";

export function Emoji({ name, alt, size = 40 }: { name: string; alt: string; size?: number }) {
  return <Image src={`/emoji/${name}.webp`} alt={alt} width={size} height={size} className="shrink-0 select-none" />;
}
