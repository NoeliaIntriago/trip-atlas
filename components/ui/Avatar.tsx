import { initialOf } from "@/lib/profile";
import type { Profile } from "@/lib/types";

/** Profile photo, or the first letter of the name on a sand-coloured circle. */
export function Avatar({ profile, email, size = 40 }: { profile: Profile; email?: string; size?: number }) {
  if (profile.avatar_url) {
    return (
      // Google photos are external; next/image would need their domain configured.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={profile.avatar_url}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-grid shrink-0 place-items-center rounded-full bg-[#f4d9b0] font-extrabold text-[#111418]"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {initialOf(profile, email)}
    </span>
  );
}
