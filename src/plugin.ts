/**
 * LokiCMS API Docs Plugin
 *
 * Generates API documentation from LokiCMS runtime with support for
 * JSON, Markdown, OpenAPI 3.0, and TypeScript output formats.
 */

import { z } from 'zod';
import * as fs from 'fs';
import * as path from 'path';
import type {
  PluginDefinition,
  PluginAPI,
  ApiDocsConfig,
  OutputFormat,
} from './types.js';
import { createDocGenerator, DocGenerator } from './services/doc-generator.js';
import { formatAsJson, formatToolsAsJson, formatContentTypesAsJson } from './formatters/json-formatter.js';
import { formatAsMarkdown, formatToolsAsMarkdown, formatContentTypesAsMarkdown } from './formatters/markdown-formatter.js';
import { formatAsOpenApi } from './formatters/openapi-formatter.js';
import { generateTypeScript, generateToolTypes, generateContentTypeTypes } from './services/typescript-generator.js';

// Plugin state
let docGenerator: DocGenerator | null = null;
let pluginConfig: ApiDocsConfig = {};

/**
 * Get the documentation generator instance
 */
export function getDocGenerator(): DocGenerator {
  if (!docGenerator) {
    throw new Error('API Docs plugin not initialized');
  }
  return docGenerator;
}

/**
 * LokiCMS API Docs Plugin Definition
 */
const plugin: PluginDefinition = {
  name: 'lokicms-api-docs',
  version: '1.0.0',
  description: 'API documentation generator with OpenAPI, Markdown, and TypeScript support',

  async register(api: PluginAPI) {
    pluginConfig = (api.config.apiDocs as ApiDocsConfig) || {};

    api.logger.info('Initializing API Docs plugin');

    // Create documentation generator
    docGenerator = createDocGenerator(api, pluginConfig, api.logger);

    // Register MCP tools
    registerMcpTools(api);

    api.logger.info('API Docs plugin registered');
  },
};

// Input types for handlers
interface DocsGenerateInput {
  format?: OutputFormat;
  includeTools?: boolean;
  includeContentTypes?: boolean;
  includeEndpoints?: boolean;
  includeExamples?: boolean;
  baseUrl?: string;
}

interface DocsToolsInput {
  format?: 'json' | 'markdown' | 'typescript';
  includeExamples?: boolean;
  filter?: string;
}

interface DocsContentTypesInput {
  format?: 'json' | 'markdown' | 'typescript';
  filter?: string;
}

interface DocsExportInput {
  format: OutputFormat;
  outputPath: string;
  includeTools?: boolean;
  includeContentTypes?: boolean;
  includeExamples?: boolean;
  baseUrl?: string;
}

interface DocsEndpointsInput {
  format?: 'json' | 'markdown' | 'openapi';
  baseUrl?: string;
  includeTools?: boolean;
  includeContentTypes?: boolean;
  groupByTag?: boolean;
}

/**
 * Register MCP tools for documentation
 */
function registerMcpTools(api: PluginAPI): void {
  // ========================================================================
  // MCP Tool: docs_generate
  // ========================================================================
  api.mcp.registerTool('docs_generate', {
    description: 'Generate complete API documentation in specified format',
    inputSchema: z.object({
      format: z
        .enum(['json', 'markdown', 'openapi', 'typescript'])
        .optional()
        .describe('Output format (default: json)'),
      includeTools: z.boolean().optional().describe('Include MCP tools documentation'),
      includeContentTypes: z.boolean().optional().describe('Include content types documentation'),
      includeEndpoints: z.boolean().optional().describe('Include REST-like endpoints'),
      includeExamples: z.boolean().optional().describe('Include example values'),
      baseUrl: z.string().optional().describe('Base URL for endpoints (OpenAPI)'),
    }),
    handler: async (rawInput) => {
      const input = rawInput as DocsGenerateInput;
      if (!docGenerator) {
        return { error: 'API Docs plugin not initialized' };
      }

      try {
        const format = input.format || 'json';
        const docs = await docGenerator.generate({
          includeTools: input.includeTools ?? true,
          includeContentTypes: input.includeContentTypes ?? true,
          includeEndpoints: input.includeEndpoints ?? true,
          includeExamples: input.includeExamples ?? false,
        });

        let output: string;
        let mimeType: string;

        switch (format) {
          case 'markdown':
            output = formatAsMarkdown(docs, {
              includeTableOfContents: true,
              includeExamples: input.includeExamples,
            });
            mimeType = 'text/markdown';
            break;

          case 'openapi':
            output = formatAsOpenApi(docs, {
              baseUrl: input.baseUrl || pluginConfig.baseUrl,
              outputFormat: 'json',
            });
            mimeType = 'application/json';
            break;

          case 'typescript': {
            const tsOutput = generateTypeScript(docs, {
              includeTools: input.includeTools ?? true,
              includeContentTypes: input.includeContentTypes ?? true,
              includeComments: true,
            });
            output = tsOutput.code;
            mimeType = 'text/typescript';
            break;
          }

          case 'json':
          default:
            output = formatAsJson(docs, { pretty: true });
            mimeType = 'application/json';
            break;
        }

        return {
          success: true,
          format,
          mimeType,
          content: output,
          stats: {
            toolCount: docs.tools.length,
            contentTypeCount: docs.contentTypes.length,
            endpointCount: docs.endpoints?.length || 0,
          },
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Generation failed',
        };
      }
    },
  });

  // ========================================================================
  // MCP Tool: docs_tools
  // ========================================================================
  api.mcp.registerTool('docs_tools', {
    description: 'List all available MCP tools with their schemas',
    inputSchema: z.object({
      format: z
        .enum(['json', 'markdown', 'typescript'])
        .optional()
        .describe('Output format (default: json)'),
      includeExamples: z.boolean().optional().describe('Include example values'),
      filter: z.string().optional().describe('Filter tools by name prefix'),
    }),
    handler: async (rawInput) => {
      const input = rawInput as DocsToolsInput;
      if (!docGenerator) {
        return { error: 'API Docs plugin not initialized' };
      }

      try {
        let tools = await docGenerator.getTools(input.includeExamples ?? false);

        // Apply filter if specified
        if (input.filter) {
          const filterLower = input.filter.toLowerCase();
          tools = tools.filter((t) => t.name.toLowerCase().startsWith(filterLower));
        }

        const format = input.format || 'json';
        let output: string;

        switch (format) {
          case 'markdown':
            output = formatToolsAsMarkdown(tools, input.includeExamples);
            break;

          case 'typescript':
            output = generateToolTypes(tools, true);
            break;

          case 'json':
          default:
            output = formatToolsAsJson(tools, true);
            break;
        }

        return {
          success: true,
          format,
          count: tools.length,
          content: output,
          tools: tools.map((t) => ({
            name: t.name,
            description: t.description,
            parameterCount: t.parameters.length,
          })),
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Failed to get tools',
        };
      }
    },
  });

  // ========================================================================
  // MCP Tool: docs_content_types
  // ========================================================================
  api.mcp.registerTool('docs_content_types', {
    description: 'Document all content types and their fields',
    inputSchema: z.object({
      format: z
        .enum(['json', 'markdown', 'typescript'])
        .optional()
        .describe('Output format (default: json)'),
      filter: z.string().optional().describe('Filter by content type name'),
    }),
    handler: async (rawInput) => {
      const input = rawInput as DocsContentTypesInput;
      if (!docGenerator) {
        return { error: 'API Docs plugin not initialized' };
      }

      try {
        let contentTypes = await docGenerator.getContentTypes();

        // Apply filter if specified
        if (input.filter) {
          const filterLower = input.filter.toLowerCase();
          contentTypes = contentTypes.filter(
            (ct) =>
              ct.name.toLowerCase().includes(filterLower) ||
              ct.slug.toLowerCase().includes(filterLower)
          );
        }

        const format = input.format || 'json';
        let output: string;

        switch (format) {
          case 'markdown':
            output = formatContentTypesAsMarkdown(contentTypes);
            break;

          case 'typescript':
            output = generateContentTypeTypes(contentTypes, true);
            break;

          case 'json':
          default:
            output = formatContentTypesAsJson(contentTypes, true);
            break;
        }

        return {
          success: true,
          format,
          count: contentTypes.length,
          content: output,
          contentTypes: contentTypes.map((ct) => ({
            name: ct.name,
            slug: ct.slug,
            fieldCount: ct.fields.length,
          })),
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Failed to get content types',
        };
      }
    },
  });

  // ========================================================================
  // MCP Tool: docs_export
  // ========================================================================
  api.mcp.registerTool('docs_export', {
    description: 'Export documentation to a file',
    inputSchema: z.object({
      format: z
        .enum(['json', 'markdown', 'openapi', 'typescript'])
        .describe('Output format'),
      outputPath: z.string().describe('Output file path'),
      includeTools: z.boolean().optional(),
      includeContentTypes: z.boolean().optional(),
      includeExamples: z.boolean().optional(),
      baseUrl: z.string().optional().describe('Base URL for endpoints'),
    }),
    handler: async (rawInput) => {
      const input = rawInput as DocsExportInput;
      if (!docGenerator) {
        return { error: 'API Docs plugin not initialized' };
      }

      try {
        const docs = await docGenerator.generate({
          includeTools: input.includeTools ?? true,
          includeContentTypes: input.includeContentTypes ?? true,
          includeEndpoints: true,
          includeExamples: input.includeExamples ?? false,
        });

        let content: string;
        let extension: string;

        switch (input.format) {
          case 'markdown':
            content = formatAsMarkdown(docs, {
              includeTableOfContents: true,
              includeExamples: input.includeExamples,
            });
            extension = '.md';
            break;

          case 'openapi':
            content = formatAsOpenApi(docs, {
              baseUrl: input.baseUrl || pluginConfig.baseUrl,
              outputFormat: 'json',
            });
            extension = '.json';
            break;

          case 'typescript': {
            const tsOutput = generateTypeScript(docs, {
              includeTools: input.includeTools ?? true,
              includeContentTypes: input.includeContentTypes ?? true,
              includeComments: true,
            });
            content = tsOutput.code;
            extension = '.ts';
            break;
          }

          case 'json':
          default:
            content = formatAsJson(docs, { pretty: true });
            extension = '.json';
            break;
        }

        // Resolve output path
        let outputPath = input.outputPath;
        if (!path.extname(outputPath)) {
          outputPath = outputPath + extension;
        }

        // Ensure directory exists
        const dir = path.dirname(outputPath);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }

        // Write file
        fs.writeFileSync(outputPath, content, 'utf-8');

        return {
          success: true,
          format: input.format,
          outputPath: path.resolve(outputPath),
          size: Buffer.byteLength(content, 'utf-8'),
          stats: {
            toolCount: docs.tools.length,
            contentTypeCount: docs.contentTypes.length,
          },
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Export failed',
        };
      }
    },
  });

  // ========================================================================
  // MCP Tool: docs_endpoints
  // ========================================================================
  api.mcp.registerTool('docs_endpoints', {
    description: 'Generate REST-like endpoint documentation',
    inputSchema: z.object({
      format: z
        .enum(['json', 'markdown', 'openapi'])
        .optional()
        .describe('Output format (default: json)'),
      baseUrl: z.string().optional().describe('Base URL for endpoints'),
      includeTools: z.boolean().optional().describe('Include tool endpoints'),
      includeContentTypes: z.boolean().optional().describe('Include content CRUD endpoints'),
      groupByTag: z.boolean().optional().describe('Group endpoints by tag'),
    }),
    handler: async (rawInput) => {
      const input = rawInput as DocsEndpointsInput;
      if (!docGenerator) {
        return { error: 'API Docs plugin not initialized' };
      }

      try {
        const docs = await docGenerator.generate({
          includeTools: input.includeTools ?? true,
          includeContentTypes: input.includeContentTypes ?? true,
          includeEndpoints: true,
        });

        const endpoints = docs.endpoints || [];
        const format = input.format || 'json';

        if (format === 'openapi') {
          const openApiOutput = formatAsOpenApi(docs, {
            baseUrl: input.baseUrl || pluginConfig.baseUrl,
            outputFormat: 'json',
          });
          return {
            success: true,
            format: 'openapi',
            count: endpoints.length,
            content: openApiOutput,
          };
        }

        // Group by tag if requested
        let output: unknown;
        if (input.groupByTag) {
          const grouped: Record<string, typeof endpoints> = {};
          for (const endpoint of endpoints) {
            const tag = endpoint.tags?.[0] || 'General';
            if (!grouped[tag]) {
              grouped[tag] = [];
            }
            grouped[tag].push(endpoint);
          }
          output = grouped;
        } else {
          output = endpoints;
        }

        if (format === 'markdown') {
          const lines: string[] = ['# API Endpoints', ''];

          if (input.groupByTag) {
            const grouped = output as Record<string, typeof endpoints>;
            for (const [tag, tagEndpoints] of Object.entries(grouped)) {
              lines.push(`## ${tag}`);
              lines.push('');
              lines.push('| Method | Path | Summary |');
              lines.push('|--------|------|---------|');
              for (const ep of tagEndpoints) {
                lines.push(`| \`${ep.method}\` | \`${ep.path}\` | ${ep.summary} |`);
              }
              lines.push('');
            }
          } else {
            lines.push('| Method | Path | Summary |');
            lines.push('|--------|------|---------|');
            for (const ep of endpoints) {
              lines.push(`| \`${ep.method}\` | \`${ep.path}\` | ${ep.summary} |`);
            }
          }

          return {
            success: true,
            format: 'markdown',
            count: endpoints.length,
            content: lines.join('\n'),
          };
        }

        return {
          success: true,
          format: 'json',
          count: endpoints.length,
          content: JSON.stringify(output, null, 2),
          endpoints: endpoints.map((e) => ({
            method: e.method,
            path: e.path,
            summary: e.summary,
            tags: e.tags,
          })),
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Failed to get endpoints',
        };
      }
    },
  });

  api.logger.info(
    'API Docs plugin registered 5 MCP tools: docs_generate, docs_tools, docs_content_types, docs_export, docs_endpoints'
  );
}

export default plugin;
