/**
 * LokiCMS API Docs Plugin
 *
 * Generates API documentation from LokiCMS runtime with support for
 * JSON, Markdown, OpenAPI 3.0, and TypeScript output formats.
 */

// Main plugin export
export { default } from './plugin.js';
export { getDocGenerator } from './plugin.js';

// Types
export type {
  ApiDocsConfig,
  ApiDocumentation,
  ToolDocumentation,
  ContentTypeDocumentation,
  EndpointDocumentation,
  ParameterDoc,
  JsonSchema,
  JsonSchemaProperty,
  OpenApiSpec,
  TypeScriptOutput,
  TypeScriptInterface,
  OutputFormat,
  PluginDefinition,
  PluginAPI,
  Logger,
} from './types.js';

// Services
export { createDocGenerator, type DocGenerator } from './services/doc-generator.js';
export { zodToJsonSchema, extractParameters, generateExample } from './services/schema-converter.js';
export {
  generateTypeScript,
  generateToolTypes,
  generateContentTypeTypes,
  jsonSchemaToTypeScript,
} from './services/typescript-generator.js';

// Formatters
export {
  formatAsJson,
  formatToolsAsJson,
  formatContentTypesAsJson,
  formatEndpointsAsJson,
} from './formatters/json-formatter.js';
export {
  formatAsMarkdown,
  formatToolsAsMarkdown,
  formatContentTypesAsMarkdown,
} from './formatters/markdown-formatter.js';
export { formatAsOpenApi } from './formatters/openapi-formatter.js';
