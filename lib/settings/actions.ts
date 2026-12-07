"use server";

import { revalidatePath } from "next/cache";

import {
  isMissingSchema,
  NOT_CONFIGURED_MESSAGE,
  SCHEMA_NOT_READY_MESSAGE,
  toFieldErrors,
} from "@/lib/action-state";
import { getCurrentUser } from "@/lib/auth/dal";
import {
  AVATAR_BUCKET,
  AVATAR_MAX_BYTES,
  AVATAR_MAX_LABEL,
  avatarObjectPath,
  isAvatarMimeType,
} from "@/lib/settings/avatar";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { SettingsActionState } from "@/lib/settings/types";
import {
  changePasswordSchema,
  profileSchema,
} from "@/lib/validations/settings";

const SESSION_EXPIRED_MESSAGE =
  "Your session expired. Sign in again and retry.";

function friendlySettingsError(message: string) {
  const normalized = message.toLowerCase();

  if (isMissingSchema(message)) return SCHEMA_NOT_READY_MESSAGE;
  if (normalized.includes("not authenticated")) return SESSION_EXPIRED_MESSAGE;
  if (normalized.includes("invalid login credentials")) {
    return "Your current password is incorrect.";
  }
  if (normalized.includes("new password should be different")) {
    return "Choose a new password that is different from your current one.";
  }
  if (
    normalized.includes("weak password") ||
    normalized.includes("password should be at least")
  ) {
    return "Choose a stronger password with at least 8 characters, a letter and a number.";
  }
  if (normalized.includes("rate limit")) {
    return "Too many attempts. Wait a moment and try again.";
  }
  if (normalized.includes("profiles_full_name_length")) {
    return "Name must be between 1 and 120 characters.";
  }
  if (normalized.includes("profiles_avatar_url_length")) {
    return "Avatar URL is too long.";
  }
  if (normalized.includes("row-level security")) {
    return "You do not have permission to change this profile.";
  }

  return "Could not update your settings. Refresh the page and try again.";
}

function friendlyAvatarError(message: string) {
  const normalized = message.toLowerCase();

  if (normalized.includes("bucket not found")) {
    return "Avatar storage is not set up yet. Apply the latest database migration, then try again.";
  }
  if (
    normalized.includes("too large") ||
    normalized.includes("payload") ||
    normalized.includes("exceeded")
  ) {
    return `Choose an image smaller than ${AVATAR_MAX_LABEL}.`;
  }
  if (normalized.includes("mime") || normalized.includes("content type")) {
    return "Choose a JPG, PNG or WebP image.";
  }
  if (normalized.includes("row-level security") || normalized.includes("policy")) {
    return "You do not have permission to change this photo.";
  }

  return "Could not update your photo. Refresh the page and try again.";
}

function revalidateProfilePaths() {
  // The account name and avatar render in the shell, so refresh the layout.
  revalidatePath("/", "layout");
  revalidatePath("/settings/profile");
}

export async function updateProfile(
  _prevState: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  const parsed = profileSchema.safeParse({
    fullName: String(formData.get("fullName") ?? ""),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  const user = await getCurrentUser();

  if (!user) {
    return { status: "error", message: SESSION_EXPIRED_MESSAGE };
  }

  const fullName = parsed.data.fullName;
  const supabase = await createClient();

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ full_name: fullName })
    .eq("id", user.id);

  if (profileError) {
    return {
      status: "error",
      message: friendlySettingsError(profileError.message),
    };
  }

  // Keep auth metadata in sync so the shell updates without a fresh sign-in.
  const { error: authError } = await supabase.auth.updateUser({
    data: { full_name: fullName },
  });

  if (authError) {
    return {
      status: "error",
      message: friendlySettingsError(authError.message),
    };
  }

  revalidateProfilePaths();

  return { status: "success", message: "Profile updated." };
}

export async function updateAvatar(
  _prevState: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  const user = await getCurrentUser();

  if (!user) {
    return { status: "error", message: SESSION_EXPIRED_MESSAGE };
  }

  const supabase = await createClient();
  const path = avatarObjectPath(user.id);
  const removing = formData.get("intent") === "remove";

  if (removing) {
    const { error: storageError } = await supabase.storage
      .from(AVATAR_BUCKET)
      .remove([path]);

    if (storageError && !/not found/i.test(storageError.message)) {
      return {
        status: "error",
        message: friendlyAvatarError(storageError.message),
      };
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .update({ avatar_url: null })
      .eq("id", user.id);

    if (profileError) {
      return {
        status: "error",
        message: friendlySettingsError(profileError.message),
      };
    }

    await supabase.auth.updateUser({ data: { avatar_url: null } });
    revalidateProfilePaths();

    return { status: "success", message: "Profile photo removed." };
  }

  const file = formData.get("avatar");

  if (!(file instanceof File) || file.size === 0) {
    return {
      status: "error",
      message: "Choose an image to upload.",
      fieldErrors: { avatar: ["Choose an image to upload."] },
    };
  }

  if (!isAvatarMimeType(file.type)) {
    return {
      status: "error",
      message: "Choose a JPG, PNG or WebP image.",
      fieldErrors: { avatar: ["Choose a JPG, PNG or WebP image."] },
    };
  }

  if (file.size > AVATAR_MAX_BYTES) {
    return {
      status: "error",
      message: `Choose an image smaller than ${AVATAR_MAX_LABEL}.`,
      fieldErrors: {
        avatar: [`Choose an image smaller than ${AVATAR_MAX_LABEL}.`],
      },
    };
  }

  const { error: uploadError } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: true,
    });

  if (uploadError) {
    return {
      status: "error",
      message: friendlyAvatarError(uploadError.message),
    };
  }

  const { data: publicUrlData } = supabase.storage
    .from(AVATAR_BUCKET)
    .getPublicUrl(path);
  const avatarUrl = `${publicUrlData.publicUrl}?v=${Date.now()}`;

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ avatar_url: avatarUrl })
    .eq("id", user.id);

  if (profileError) {
    return {
      status: "error",
      message: friendlySettingsError(profileError.message),
    };
  }

  // Mirror the URL in auth metadata so the shell can render it immediately.
  await supabase.auth.updateUser({ data: { avatar_url: avatarUrl } });
  revalidateProfilePaths();

  return { status: "success", message: "Profile photo updated." };
}

export async function changePassword(
  _prevState: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE };
  }

  const parsed = changePasswordSchema.safeParse({
    currentPassword: String(formData.get("currentPassword") ?? ""),
    newPassword: String(formData.get("newPassword") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  const user = await getCurrentUser();

  if (!user?.email) {
    return { status: "error", message: SESSION_EXPIRED_MESSAGE };
  }

  const supabase = await createClient();

  // Verify the current password before allowing a change.
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.currentPassword,
  });

  if (verifyError) {
    return {
      status: "error",
      message: "Your current password is incorrect.",
      fieldErrors: {
        currentPassword: ["Your current password is incorrect."],
      },
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });

  if (error) {
    return {
      status: "error",
      message: friendlySettingsError(error.message),
    };
  }

  const signOutOthers = formData.get("signOutOthers") === "on";

  if (signOutOthers) {
    // Keep this session; revoke refresh tokens for every other device.
    await supabase.auth.signOut({ scope: "others" });
  }

  revalidatePath("/settings/profile");

  return {
    status: "success",
    message: signOutOthers
      ? "Password updated. Other devices have been signed out."
      : "Password updated.",
  };
}
