export const AVATAR_BUCKET = "avatars";

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_MAX_LABEL = "2 MB";

export const AVATAR_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AvatarMimeType = (typeof AVATAR_MIME_TYPES)[number];

export function isAvatarMimeType(value: string): value is AvatarMimeType {
  return (AVATAR_MIME_TYPES as readonly string[]).includes(value);
}

/** Every user gets a single stable object so uploads replace the previous photo. */
export function avatarObjectPath(userId: string) {
  return `${userId}/avatar`;
}
