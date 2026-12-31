import { z } from "zod";

export const userRoleSchema = z.enum(["ROLE_USER", "ROLE_ADMIN"]);
export type UserRole = z.infer<typeof userRoleSchema>;

export const projectStatusSchema = z.enum([
  "NEW",
  "ANALYZING",
  "ANALYZED",
  "APPROVED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
]);
export type ProjectStatus = z.infer<typeof projectStatusSchema>;

export const analysisSourceSchema = z.enum(["AI_ASSISTED", "RULE_BASED"]);
export type AnalysisSource = z.infer<typeof analysisSourceSchema>;

export const ALLOWED_STATUS_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  NEW: ["ANALYZING", "CANCELLED"],
  ANALYZING: ["ANALYZED", "NEW", "CANCELLED"],
  ANALYZED: ["APPROVED", "CANCELLED"],
  APPROVED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export const userSummaryResponseSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  role: userRoleSchema,
});
export type UserSummaryResponse = z.infer<typeof userSummaryResponseSchema>;

export const authResponseSchema = z.object({
  accessToken: z.string().min(1),
  tokenType: z.string().min(1),
  expiresIn: z.number().positive(),
  user: userSummaryResponseSchema,
});
export type AuthResponse = z.infer<typeof authResponseSchema>;

export const technologySuggestionSchema = z.object({
  name: z.string(),
  reason: z.string(),
});

export const technologyRecommendationsSchema = z.object({
  note: z.string().nullable().optional(),
  frontend: z.array(technologySuggestionSchema).default([]),
  backend: z.array(technologySuggestionSchema).default([]),
  database: z.array(technologySuggestionSchema).default([]),
  authentication: z.array(technologySuggestionSchema).default([]),
  hosting: z.array(technologySuggestionSchema).default([]),
  externalServices: z.array(technologySuggestionSchema).default([]),
});
export type TechnologyRecommendations = z.infer<
  typeof technologyRecommendationsSchema
>;

export const projectAnalysisSchema = z.object({
  projectType: z.string().nullable(),
  pageCount: z.number().int().nullable(),
  deadline: z.string().nullable(),
  features: z.array(z.string()).default([]),
  complexity: z.string().nullable(),
  complexityReasons: z.array(z.string()).default([]),
  budget: z.string().nullable(),
  userRoles: z.array(z.string()).default([]),
  authenticationRequired: z.boolean().nullable(),
  databaseRequired: z.boolean().nullable(),
  thirdPartyIntegrations: z.array(z.string()).default([]),
  functionalRequirements: z.array(z.string()).default([]),
  nonFunctionalRequirements: z.array(z.string()).default([]),
  technicalConstraints: z.array(z.string()).default([]),
  confirmedRequirements: z.array(z.string()).default([]),
  assumptions: z.array(z.string()).default([]),
  missingInformation: z.array(z.string()).default([]),
  contradictoryRequirements: z.array(z.string()).default([]),
  clarificationQuestions: z.array(z.string()).default([]),
  technologyRecommendations: technologyRecommendationsSchema.nullable(),
});
export type ProjectAnalysis = z.infer<typeof projectAnalysisSchema>;

export const projectDetailResponseSchema = z.object({
  id: z.string().min(1),
  clientRequest: z.string(),
  projectType: z.string().nullable(),
  pageCount: z.number().int().nullable(),
  deadline: z.string().nullable(),
  complexity: z.string().nullable(),
  status: projectStatusSchema,
  features: z.array(z.string()).default([]),
  version: z.number().int(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});
export type ProjectDetailResponse = z.infer<typeof projectDetailResponseSchema>;

export function pageResponseSchema<T extends z.ZodTypeAny>(itemSchema: T) {
  return z.object({
    content: z.array(itemSchema),
    page: z.number().int().nonnegative(),
    size: z.number().int().positive(),
    totalElements: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  });
}

export const projectPageResponseSchema = pageResponseSchema(
  projectDetailResponseSchema,
);
export type ProjectPageResponse = z.infer<typeof projectPageResponseSchema>;

export const persistedProjectAnalysisResponseSchema = z.object({
  projectId: z.string().min(1),
  clientRequest: z.string(),
  status: projectStatusSchema,
  analysisSource: analysisSourceSchema,
  version: z.number().int(),
  analyzedAt: z.string().min(1),
  analysis: projectAnalysisSchema,
});
export type PersistedProjectAnalysisResponse = z.infer<
  typeof persistedProjectAnalysisResponseSchema
>;

export const projectResponseSchema = z.object({
  message: z.string(),
  status: z.string(),
  analysis: projectAnalysisSchema.nullable(),
  analysisSource: analysisSourceSchema.nullable(),
});
export type ProjectResponse = z.infer<typeof projectResponseSchema>;

export const backendHealthSchema = z.object({
  application: z.string(),
  status: z.string(),
});
export type BackendHealth = z.infer<typeof backendHealthSchema>;

export interface UpdateProjectInput {
  clientRequest: string;
  projectType?: string | null;
  pageCount?: number | null;
  deadline?: string | null;
  complexity?: string | null;
  features?: string[];
}
