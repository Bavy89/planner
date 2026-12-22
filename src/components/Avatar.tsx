import { initials } from "../lib/dates";

/** Profilbilde i sirkel, eller initialer når bildet mangler. Dekorativt: navnet står alltid ved siden av. */
export function Avatar({ name, photo, large }: { name: string; photo: string; large?: boolean }) {
  return (
    <span className={`avatar${large ? " avatar--lg" : ""}`} aria-hidden="true">
      {photo ? <img src={photo} alt="" /> : initials(name)}
    </span>
  );
}
