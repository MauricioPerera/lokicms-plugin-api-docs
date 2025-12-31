/**
 * LokiCMS API Docs Plugin - Type Definitions
 */

import type { z } from 'zod';

// =============================================================================
// Plugin Configuration
// =============================================================================

export interface ApiDocsConfig {
  /** API title for documentation */
  title?: string;
  /** API version */
  version?: string;
  /** API description */
  description?: string;
  /** Base URL for endpoints */
  baseUrl?: string;
  /** Include example values in documentation */
  includeExamples?: boolean;
  /** Default output directory for exports */
  outputDir?: string;
}

// =============================================================================
// Plugin API (from LokiCMS)
// =============================================================================

export interface Logger {
  info: (msg: string, ...args: unknown[]) => void;
  warn: (msg: string, ...args: unknown[]) => void;
  error: (msg: string, ...args: unknown[]) => void;
  debug: (msg: string, ...args: unknown[]) => void;
}

export interface McpToolDefinition {
  description: string;
  inputSchema: z.ZodType;
  handler: (input: unknown) => Promise<unknown>;
}

export interface McpApi {
  registerTool: (name: string, definition: McpToolDefinition) => void;
  getTools?: () => Map<string, McpToolDefinition>;
  listTools?: () => string[];
}

export interface ContentTypeField {
  name: string;
  type: string;
  required?: boolean;
  description?: string;
  options?: unknown;
}

export interface ContentType {
  name: string;
  slug: string;
  fields: ContentTypeField[];
  description?: string;
}

export interface ContentApi {
  getContentTypes?: () => ContentType[];
  listContentTypes?: () => string[];
}

export interface PluginAPI {
  config: Record<string, unknown>;
  logger: Logger;
  mcp: McpApi;
  content?: ContentApi;
  getCurrentUser?: () => { id: string; name?: string } | null;
}

export interface PluginDefinition {
  name: string;
  version: string;
  description: string;
  register: (api: PluginAPI) => Promise<void> | void;
}

// =============================================================================
// Documentation Types
// =============================================================================

export type OutputFormat = 'json' | 'markdown' | 'openapi' | 'typescript';

export interface JsonSchemaProperty {
  type?: string;
  description?: string;
  enum?: string[];
  items?: JsonSchemaProperty;
  properties?: Record<string, JsonSchemaProperty>;
  required?: string[];
  default?: unknown;
  example?: unknown;
  format?: string;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  nullable?: boolean;
  oneOf?: JsonSchemaProperty[];
  anyOf?: JsonSchemaProperty[];
  allOf?: JsonSchemaProperty[];
  $ref?: string;
  additionalProperties?: JsonSchemaProperty | boolean;
}

export interface JsonSchema extends JsonSchemaProperty {
  $schema?: string;
  title?: string;
  definitions?: Record<string, JsonSchemaProperty>;
}

export interface ParameterDoc {
  name: string;
  type: string;
  required: boolean;
  description?: string;
  default?: unknown;
  example?: unknown;
  enum?: string[];
}

export interface ToolDocumentation {
  name: string;
  description: string;
  parameters: ParameterDoc[];
  inputSchema: JsonSchema;
  examples?: Array<{
    name: string;
    input: Record<string, unknown>;
    description?: string;
  }>;
}

export interface ContentTypeDocumentation {
  name: string;
  slug: string;
  description?: string;
  fields: Array<{
    name: string;
    type: string;
    required: boolean;
    description?: string;
    options?: unknown;
  }>;
}

export interface ApiDocumentation {
  info: {
    title: string;
    version: string;
    description: string;
    generatedAt: string;
  };
  tools: ToolDocumentation[];
  contentTypes: ContentTypeDocumentation[];
  endpoints?: EndpointDocumentation[];
}

export interface EndpointDocumentation {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  path: string;
  summary: string;
  description?: string;
  parameters?: ParameterDoc[];
  requestBody?: JsonSchema;
  responses?: Record<string, {
    description: string;
    schema?: JsonSchema;
  }>;
  tags?: string[];
}

// =============================================================================
// OpenAPI Types
// =============================================================================

export interface OpenApiInfo {
  title: string;
  version: string;
  description?: string;
  contact?: {
    name?: string;
    url?: string;
    email?: string;
  };
  license?: {
    name: string;
    url?: string;
  };
}

export interface OpenApiServer {
  url: string;
  description?: string;
}

export interface OpenApiParameter {
  name: string;
  in: 'query' | 'header' | 'path' | 'cookie';
  description?: string;
  required?: boolean;
  schema: JsonSchemaProperty;
}

export interface OpenApiRequestBody {
  description?: string;
  required?: boolean;
  content: {
    [mediaType: string]: {
      schema: JsonSchemaProperty;
      example?: unknown;
    };
  };
}

export interface OpenApiResponse {
  description: string;
  content?: {
    [mediaType: string]: {
      schema: JsonSchemaProperty;
      example?: unknown;
    };
  };
}

export interface OpenApiOperation {
  summary?: string;
  description?: string;
  operationId?: string;
  tags?: string[];
  parameters?: OpenApiParameter[];
  requestBody?: OpenApiRequestBody;
  responses: Record<string, OpenApiResponse>;
}

export interface OpenApiPath {
  get?: OpenApiOperation;
  post?: OpenApiOperation;
  put?: OpenApiOperation;
  delete?: OpenApiOperation;
  patch?: OpenApiOperation;
}

export interface OpenApiSpec {
  openapi: '3.0.0' | '3.0.3' | '3.1.0';
  info: OpenApiInfo;
  servers?: OpenApiServer[];
  paths: Record<string, OpenApiPath>;
  components?: {
    schemas?: Record<string, JsonSchemaProperty>;
    securitySchemes?: Record<string, unknown>;
  };
  tags?: Array<{
    name: string;
    description?: string;
  }>;
}

// =============================================================================
// TypeScript Generation Types
// =============================================================================

export interface TypeScriptInterface {
  name: string;
  properties: Array<{
    name: string;
    type: string;
    optional: boolean;
    description?: string;
  }>;
  description?: string;
}

export interface TypeScriptOutput {
  interfaces: TypeScriptInterface[];
  types: Array<{
    name: string;
    definition: string;
    description?: string;
  }>;
  code: string;
}
