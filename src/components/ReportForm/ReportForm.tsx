import React from "react";
import { ReportFormStaff, type ReportFormStaffProps } from "./ReportFormStaff";
import {
  ReportFormPublic,
  type ReportFormPublicProps,
} from "./ReportFormPublic";
import type { FormMode } from "./validation";

export type { FormMode };

/**
 * The one report form both platforms show.
 *
 * `"staff"` (the default) is the signed-in staff form, which files an incident
 * or a service request. `"public"` is the visitor-facing form on the public
 * page, which files an incident for one team and then offers to track it.
 */
export type ReportFormProps =
  | ReportFormStaffProps
  | (ReportFormPublicProps & { variant: "public" });

export const ReportForm: React.FC<ReportFormProps> = (props) =>
  props.variant === "public" ? (
    <ReportFormPublic {...props} />
  ) : (
    <ReportFormStaff {...props} />
  );
