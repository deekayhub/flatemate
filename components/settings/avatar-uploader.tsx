"use client";

import { ImageUp, Loader2, Trash2, X } from "lucide-react";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { useFormStatus } from "react-dom";

import { FormMessage, SubmitButton } from "@/components/shared/form-parts";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { updateAvatar } from "@/lib/settings/actions";
import {
  AVATAR_MAX_BYTES,
  AVATAR_MAX_LABEL,
  AVATAR_MIME_TYPES,
  isAvatarMimeType,
} from "@/lib/settings/avatar";
import { initialSettingsState } from "@/lib/settings/types";

function validateFile(file: File) {
  if (!isAvatarMimeType(file.type)) {
    return "Choose a JPG, PNG or WebP image.";
  }

  if (file.size > AVATAR_MAX_BYTES) {
    return `Choose an image smaller than ${AVATAR_MAX_LABEL}.`;
  }

  return null;
}

export function AvatarUploader({
  name,
  avatarUrl,
}: {
  name: string;
  avatarUrl: string | null;
}) {
  const [state, formAction] = useActionState(updateAvatar, initialSettingsState);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Release object URLs when the preview changes or the component unmounts.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;

    setClientError(null);

    if (!file) {
      setFileName(null);
      setPreviewUrl(null);
      return;
    }

    const error = validateFile(file);

    if (error) {
      setClientError(error);
      setFileName(null);
      setPreviewUrl(null);
      event.target.value = "";
      return;
    }

    setFileName(file.name);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function cancelSelection() {
    if (inputRef.current) inputRef.current.value = "";
    setFileName(null);
    setPreviewUrl(null);
    setClientError(null);
  }

  const shownUrl = previewUrl ?? avatarUrl;
  const error = clientError ?? state.fieldErrors?.avatar?.[0];
  const hasPhoto = Boolean(shownUrl);

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <UserAvatar
        key={shownUrl ?? "initials"}
        name={name || "FlatMate member"}
        avatarUrl={shownUrl}
        className="size-20 text-xl"
      />

      <div className="min-w-0 flex-1 space-y-3">
        <div className="space-y-1">
          <p className="text-sm font-medium">Profile photo</p>
          <p className="text-xs text-muted-foreground">
            JPG, PNG or WebP up to {AVATAR_MAX_LABEL}. Initials are shown when
            no photo is set.
          </p>
        </div>

        <form action={formAction} className="space-y-3">
          <input
            ref={inputRef}
            type="file"
            name="avatar"
            accept={AVATAR_MIME_TYPES.join(",")}
            onChange={handleFileChange}
            aria-label="Choose a profile photo"
            className="sr-only"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => inputRef.current?.click()}
            >
              <ImageUp aria-hidden />
              {hasPhoto ? "Change photo" : "Upload photo"}
            </Button>

            {fileName ? (
              <SubmitButton
                pendingText="Uploading"
                size="sm"
                className="w-auto"
              >
                Save photo
              </SubmitButton>
            ) : null}

            {avatarUrl && !fileName ? <RemoveAvatarButton /> : null}

            {fileName ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={cancelSelection}
              >
                <X aria-hidden />
                Cancel
              </Button>
            ) : null}
          </div>

          {fileName ? (
            <p className="truncate text-xs text-muted-foreground">
              Selected: {fileName}
            </p>
          ) : null}

          {error ? (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          {state.message && !state.fieldErrors ? (
            <FormMessage
              status={state.status === "success" ? "success" : "error"}
              message={state.message}
            />
          ) : null}
        </form>
      </div>
    </div>
  );
}

function RemoveAvatarButton() {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      name="intent"
      value="remove"
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={(event) => {
        if (!window.confirm("Remove your profile photo?")) {
          event.preventDefault();
        }
      }}
    >
      {pending ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
      ) : (
        <Trash2 aria-hidden />
      )}
      Remove
    </Button>
  );
}
