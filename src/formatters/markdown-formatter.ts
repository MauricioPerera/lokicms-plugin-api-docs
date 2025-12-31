/**
 * Markdown Formatter
 * Outputs API documentation as readable Markdown
 */

import type {
  ApiDocumentation,
  ToolDocumentation,
  ContentTypeDocumentation,
  EndpointDocumentation,
  ParameterDoc,
} from '../types.js';

/**
 * Format complete documentation as Markdown
 */
export function formatAsMarkdown(
  docs: ApiDocumentation,
  options: {
    includeTableOfContents?: boolean;
    includeExamples?: boolean;
  } = {}
): string {
  const { includeTableOfContents = true, includeExamples = false } = options;
  const lines: string[] = [];

  // Title
  lines.push(`# ${docs.info.title}`);
  lines.push('');
  lines.push(docs.info.description);
  lines.push('');
  lines.push(`**Version:** ${docs.info.version}`);
  lines.push(`**Generated:** ${docs.info.generatedAt}`);
  lines.push('');

  // Table of Contents
  if (includeTableOfContents) {
    lines.push('## Table of Contents');
    lines.push('');
    if (docs.tools.length > 0) {
      lines.push('- [MCP Tools](#mcp-tools)');
      for (const tool of docs.tools) {
        lines.push(`  - [${tool.name}](#${tool.name.toLowerCase().replace(/_/g, '-')})`);
      }
    }
    if (docs.contentTypes.length > 0) {
      lines.push('- [Content Types](#content-types)');
      for (const type of docs.contentTypes) {
        lines.push(`  - [${type.name}](#${type.slug.toLowerCase()})`);
      }
    }
    if (docs.endpoints && docs.endpoints.length > 0) {
      lines.push('- [Endpoints](#endpoints)');
    }
    lines.push('');
  }

  // MCP Tools Section
  if (docs.tools.length > 0) {
    lines.push('---');
    lines.push('');
    lines.push('## MCP Tools');
    lines.push('');

    for (const tool of docs.tools) {
      lines.push(...formatTool(tool, includeExamples));
      lines.push('');
    }
  }

  // Content Types Section
  if (docs.contentTypes.length > 0) {
    lines.push('---');
    lines.push('');
    lines.push('## Content Types');
    lines.push('');

    for (const contentType of docs.contentTypes) {
      lines.push(...formatContentType(contentType));
      lines.push('');
    }
  }

  // Endpoints Section
  if (docs.endpoints && docs.endpoints.length > 0) {
    lines.push('---');
    lines.push('');
    lines.push('## Endpoints');
    lines.push('');
    lines.push(...formatEndpointsTable(docs.endpoints));
  }

  return lines.join('\n');
}

/**
 * Format a single MCP tool as Markdown
 */
function formatTool(tool: ToolDocumentation, includeExamples = false): string[] {
  const lines: string[] = [];

  lines.push(`### ${tool.name}`);
  lines.push('');
  lines.push(tool.description);
  lines.push('');

  if (tool.parameters.length > 0) {
    lines.push('**Parameters:**');
    lines.push('');
    lines.push('| Name | Type | Required | Description |');
    lines.push('|------|------|----------|-------------|');

    for (const param of tool.parameters) {
      const required = param.required ? 'Yes' : 'No';
      const description = formatDescription(param);
      lines.push(`| \`${param.name}\` | ${param.type} | ${required} | ${description} |`);
    }
    lines.push('');
  } else {
    lines.push('*No parameters required*');
    lines.push('');
  }

  if (includeExamples && tool.examples && tool.examples.length > 0) {
    lines.push('**Examples:**');
    lines.push('');
    for (const example of tool.examples) {
      lines.push(`*${example.name}*${example.description ? ` - ${example.description}` : ''}`);
      lines.push('');
      lines.push('```json');
      lines.push(JSON.stringify(example.input, null, 2));
      lines.push('```');
      lines.push('');
    }
  }

  return lines;
}

/**
 * Format parameter description with enum and default
 */
function formatDescription(param: ParameterDoc): string {
  let desc = param.description || '-';

  if (param.enum && param.enum.length > 0) {
    desc += ` (${param.enum.map(v => `\`${v}\``).join(', ')})`;
  }

  if (param.default !== undefined) {
    desc += ` Default: \`${JSON.stringify(param.default)}\``;
  }

  return desc;
}

/**
 * Format a content type as Markdown
 */
function formatContentType(contentType: ContentTypeDocumentation): string[] {
  const lines: string[] = [];

  lines.push(`### ${contentType.name}`);
  lines.push('');
  if (contentType.description) {
    lines.push(contentType.description);
    lines.push('');
  }
  lines.push(`**Slug:** \`${contentType.slug}\``);
  lines.push('');

  if (contentType.fields.length > 0) {
    lines.push('**Fields:**');
    lines.push('');
    lines.push('| Name | Type | Required | Description |');
    lines.push('|------|------|----------|-------------|');

    for (const field of contentType.fields) {
      const required = field.required ? 'Yes' : 'No';
      const description = field.description || '-';
      lines.push(`| \`${field.name}\` | ${field.type} | ${required} | ${description} |`);
    }
    lines.push('');
  }

  return lines;
}

/**
 * Format endpoints as a table
 */
function formatEndpointsTable(endpoints: EndpointDocumentation[]): string[] {
  const lines: string[] = [];

  // Group by tags
  const grouped = new Map<string, EndpointDocumentation[]>();

  for (const endpoint of endpoints) {
    const tag = endpoint.tags?.[0] || 'General';
    if (!grouped.has(tag)) {
      grouped.set(tag, []);
    }
    grouped.get(tag)!.push(endpoint);
  }

  for (const [tag, tagEndpoints] of grouped) {
    lines.push(`### ${tag}`);
    lines.push('');
    lines.push('| Method | Path | Summary |');
    lines.push('|--------|------|---------|');

    for (const endpoint of tagEndpoints) {
      lines.push(`| \`${endpoint.method}\` | \`${endpoint.path}\` | ${endpoint.summary} |`);
    }
    lines.push('');
  }

  return lines;
}

/**
 * Format tools only as Markdown
 */
export function formatToolsAsMarkdown(
  tools: ToolDocumentation[],
  includeExamples = false
): string {
  const lines: string[] = [];

  lines.push('# MCP Tools');
  lines.push('');

  for (const tool of tools) {
    lines.push(...formatTool(tool, includeExamples));
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Format content types only as Markdown
 */
export function formatContentTypesAsMarkdown(
  contentTypes: ContentTypeDocumentation[]
): string {
  const lines: string[] = [];

  lines.push('# Content Types');
  lines.push('');

  for (const contentType of contentTypes) {
    lines.push(...formatContentType(contentType));
    lines.push('');
  }

  return lines.join('\n');
}
