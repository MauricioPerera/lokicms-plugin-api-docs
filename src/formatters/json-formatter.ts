/**
 * JSON Formatter
 * Outputs API documentation as formatted JSON
 */

import type { ApiDocumentation } from '../types.js';

/**
 * Format documentation as JSON
 */
export function formatAsJson(
  docs: ApiDocumentation,
  options: {
    pretty?: boolean;
    includeMetadata?: boolean;
  } = {}
): string {
  const { pretty = true, includeMetadata = true } = options;

  const output = includeMetadata
    ? docs
    : {
        tools: docs.tools,
        contentTypes: docs.contentTypes,
        endpoints: docs.endpoints,
      };

  return pretty
    ? JSON.stringify(output, null, 2)
    : JSON.stringify(output);
}

/**
 * Format a subset of documentation as JSON
 */
export function formatToolsAsJson(
  tools: ApiDocumentation['tools'],
  pretty = true
): string {
  return pretty
    ? JSON.stringify({ tools }, null, 2)
    : JSON.stringify({ tools });
}

/**
 * Format content types as JSON
 */
export function formatContentTypesAsJson(
  contentTypes: ApiDocumentation['contentTypes'],
  pretty = true
): string {
  return pretty
    ? JSON.stringify({ contentTypes }, null, 2)
    : JSON.stringify({ contentTypes });
}

/**
 * Format endpoints as JSON
 */
export function formatEndpointsAsJson(
  endpoints: ApiDocumentation['endpoints'],
  pretty = true
): string {
  return pretty
    ? JSON.stringify({ endpoints }, null, 2)
    : JSON.stringify({ endpoints });
}
