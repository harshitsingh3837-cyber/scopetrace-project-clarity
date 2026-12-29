import * as React from "react";

import { Button, type ButtonProps } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export interface IconButtonProps extends Omit<ButtonProps, "size" | "asChild" | "aria-label"> {
  /** Required accessible name; also shown as the tooltip. */
  label: string;
  size?: "icon-xs" | "icon-sm" | "icon" | "icon-lg";
}

/** Icon-only button. Always has an accessible name and a tooltip showing it. */
const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, size = "icon", variant = "outline", type = "button", children, ...props }, ref) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button ref={ref} type={type} size={size} variant={variant} aria-label={label} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  ),
);
IconButton.displayName = "IconButton";

export { IconButton };
