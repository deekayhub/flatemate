import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

const styles = {
  info: {
    container: "border-info/25 bg-info/5 text-foreground",
    icon: "text-info",
    Icon: Info,
  },
  success: {
    container: "border-success/25 bg-success/5 text-foreground",
    icon: "text-success",
    Icon: CheckCircle2,
  },
  warning: {
    container: "border-warning/30 bg-warning/5 text-foreground",
    icon: "text-warning",
    Icon: TriangleAlert,
  },
  destructive: {
    container: "border-destructive/25 bg-destructive/5 text-foreground",
    icon: "text-destructive",
    Icon: AlertCircle,
  },
} as const;

type AlertProps = ComponentProps<"div"> & {
  variant?: keyof typeof styles;
};

function Alert({ className, variant = "info", children, ...props }: AlertProps) {
  const { container, icon, Icon } = styles[variant];

  return (
    <div
      role="alert"
      data-slot="alert"
      className={cn(
        "flex items-start gap-3 rounded-lg border px-4 py-3 text-sm",
        container,
        className,
      )}
      {...props}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", icon)} aria-hidden />
      <div className="min-w-0 space-y-1">{children}</div>
    </div>
  );
}

function AlertTitle({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="alert-title"
      className={cn("font-medium", className)}
      {...props}
    />
  );
}

function AlertDescription({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="alert-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

export { Alert, AlertDescription, AlertTitle };
