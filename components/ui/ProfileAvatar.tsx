import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initialOf } from "@/lib/profile";
import type { Profile } from "@/lib/types";

/** Profile photo, or the first letter of the name on a sand-coloured circle. */
export function ProfileAvatar({ profile, email, size = 40 }: { profile: Profile; email?: string; size?: number }) {
  return (
    <Avatar aria-hidden="true" style={{ width: size, height: size }}>
      {profile.avatar_url && <AvatarImage src={profile.avatar_url} alt="" referrerPolicy="no-referrer" />}
      {/* The delay keeps the letter from flashing while a photo loads. */}
      <AvatarFallback
        delay={profile.avatar_url ? 600 : undefined}
        className="bg-[#f4d9b0] font-extrabold text-[#111418]"
        style={{ fontSize: size * 0.42 }}
      >
        {initialOf(profile, email)}
      </AvatarFallback>
    </Avatar>
  );
}
