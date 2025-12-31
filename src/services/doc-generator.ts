/**
 * Documentation Generator Service
 * Introspects LokiCMS runtime to generate API documentation
 */

import type {
  PluginAPI,
  ApiDocsConfig,
  ApiDocumentation,
  ToolDocumentation,
  ContentTypeDocumentation,
  EndpointDocumentation,
  Logger,
  JsonSchema,
  JsonSchemaProperty,
} from '../types.js';
import { zodToJsonSchema, extractParameters } from './schema-converter.js';

/**
 * Create a documentation generator instance
 */
export function createDocGenerator(
  api: PluginAPI,
  config: ApiDocsConfig,
  logger: Logger
) {
  // Cache for generated documentation
  let cachedDocs: ApiDocumentation | null = null;
  let cacheTimestamp = 0;
  const CACHE_TTL_MS = 60000; // 1 minute

  /**
   * Generate complete API documentation
   */
  async function generate(options: {
    includeTools?: boolean;
    includeContentTypes?: boolean;
    includeEndpoints?: boolean;
    includeExamples?: boolean;
    forceRefresh?: boolean;
  } = {}): Promise<ApiDocumentation> {
    const {
      includeTools = true,
      includeContentTypes = true,
      includeEndpoints = true,
      includeExamples = config.includeExamples ?? false,
      forceRefresh = false,
    } = options;

    // Return cached if still valid
    if (!forceRefresh && cachedDocs && Date.now() - cacheTimestamp < CACHE_TTL_MS) {
      return cachedDocs;
    }

    logger.debug('Generating API documentation');

    const docs: ApiDocumentation = {
      info: {
        title: config.title || 'LokiCMS API',
        version: config.version || '1.0.0',
        description: config.description || 'LokiCMS API Documentation',
        generatedAt: new Date().toISOString(),
      },
      tools: [],
      contentTypes: [],
      endpoints: [],
    };

    if (includeTools) {
      docs.tools = await introspectTools(includeExamples);
    }

    if (includeContentTypes) {
      docs.contentTypes = await introspectContentTypes();
    }

    if (includeEndpoints) {
      docs.endpoints = generateEndpoints(docs.tools, docs.contentTypes);
    }

    // Update cache
    cachedDocs = docs;
    cacheTimestamp = Date.now();

    logger.info(`Generated documentation: ${docs.tools.length} tools, ${docs.contentTypes.length} content types`);

    return docs;
  }

  /**
   * Introspect registered MCP tools
   */
  async function introspectTools(includeExamples = false): Promise<ToolDocumentation[]> {
    const tools: ToolDocumentation[] = [];

    // Try to get tools from MCP API
    const mcpTools = api.mcp.getTools?.() || new Map();

    for (const [name, definition] of mcpTools) {
      try {
        const inputSchema = zodToJsonSchema(definition.inputSchema, includeExamples);
        const parameters = extractParameters(definition.inputSchema, includeExamples);

        const toolDoc: ToolDocumentation = {
          name,
          description: definition.description,
          parameters,
          inputSchema,
        };

        if (includeExamples) {
          toolDoc.examples = generateToolExamples(name, parameters);
        }

        tools.push(toolDoc);
      } catch (error) {
        logger.warn(`Failed to document tool ${name}: ${error}`);
      }
    }

    // Sort alphabetically
    tools.sort((a, b) => a.name.localeCompare(b.name));

    return tools;
  }

  /**
   * Introspect content types
   */
  async function introspectContentTypes(): Promise<ContentTypeDocumentation[]> {
    const contentTypes: ContentTypeDocumentation[] = [];

    // Try to get content types from content API
    const types = api.content?.getContentTypes?.() || [];

    for (const type of types) {
      contentTypes.push({
        name: type.name,
        slug: type.slug,
        description: type.description,
        fields: type.fields.map((field) => ({
          name: field.name,
          type: field.type,
          required: field.required ?? false,
          description: field.description,
          options: field.options,
        })),
      });
    }

    // Sort alphabetically
    contentTypes.sort((a, b) => a.name.localeCompare(b.name));

    return contentTypes;
  }

  /**
   * Generate REST-like endpoint documentation from tools
   */
  function generateEndpoints(
    tools: ToolDocumentation[],
    contentTypes: ContentTypeDocumentation[]
  ): EndpointDocumentation[] {
    const endpoints: EndpointDocumentation[] = [];
    const baseUrl = config.baseUrl || '/mcp';

    // Generate endpoints for each tool
    for (const tool of tools) {
      endpoints.push({
        method: 'POST',
        path: `${baseUrl}/${tool.name}`,
        summary: tool.description,
        description: `Execute the ${tool.name} MCP tool`,
        requestBody: tool.inputSchema,
        responses: {
          '200': {
            description: 'Successful response',
            schema: { type: 'object' },
          },
          '400': {
            description: 'Invalid input',
            schema: {
              type: 'object',
              properties: {
                error: { type: 'string' },
              },
            },
          },
        },
        tags: [getToolCategory(tool.name)],
      });
    }

    // Generate CRUD endpoints for content types
    for (const contentType of contentTypes) {
      const basePath = `${baseUrl}/content/${contentType.slug}`;

      // List
      endpoints.push({
        method: 'GET',
        path: basePath,
        summary: `List ${contentType.name} entries`,
        description: `Retrieve a list of ${contentType.name} entries`,
        parameters: [
          { name: 'limit', type: 'number', required: false, description: 'Maximum entries to return' },
          { name: 'offset', type: 'number', required: false, description: 'Number of entries to skip' },
        ],
        responses: {
          '200': {
            description: 'List of entries',
            schema: {
              type: 'array',
              items: generateContentTypeSchema(contentType),
            },
          },
        },
        tags: ['Content'],
      });

      // Get by ID
      endpoints.push({
        method: 'GET',
        path: `${basePath}/{id}`,
        summary: `Get ${contentType.name} by ID`,
        description: `Retrieve a single ${contentType.name} entry by its ID`,
        parameters: [
          { name: 'id', type: 'string', required: true, description: 'Entry ID' },
        ],
        responses: {
          '200': {
            description: 'Entry details',
            schema: generateContentTypeSchema(contentType),
          },
          '404': {
            description: 'Entry not found',
          },
        },
        tags: ['Content'],
      });

      // Create
      endpoints.push({
        method: 'POST',
        path: basePath,
        summary: `Create ${contentType.name}`,
        description: `Create a new ${contentType.name} entry`,
        requestBody: generateContentTypeSchema(contentType),
        responses: {
          '201': {
            description: 'Entry created',
            schema: generateContentTypeSchema(contentType),
          },
          '400': {
            description: 'Invalid input',
          },
        },
        tags: ['Content'],
      });

      // Update
      endpoints.push({
        method: 'PUT',
        path: `${basePath}/{id}`,
        summary: `Update ${contentType.name}`,
        description: `Update an existing ${contentType.name} entry`,
        parameters: [
          { name: 'id', type: 'string', required: true, description: 'Entry ID' },
        ],
        requestBody: generateContentTypeSchema(contentType),
        responses: {
          '200': {
            description: 'Entry updated',
            schema: generateContentTypeSchema(contentType),
          },
          '404': {
            description: 'Entry not found',
          },
        },
        tags: ['Content'],
      });

      // Delete
      endpoints.push({
        method: 'DELETE',
        path: `${basePath}/{id}`,
        summary: `Delete ${contentType.name}`,
        description: `Delete a ${contentType.name} entry`,
        parameters: [
          { name: 'id', type: 'string', required: true, description: 'Entry ID' },
        ],
        responses: {
          '204': {
            description: 'Entry deleted',
          },
          '404': {
            description: 'Entry not found',
          },
        },
        tags: ['Content'],
      });
    }

    return endpoints;
  }

  /**
   * Generate JSON Schema from content type
   */
  function generateContentTypeSchema(contentType: ContentTypeDocumentation): JsonSchema {
    const properties: Record<string, JsonSchemaProperty> = {
      id: { type: 'string', description: 'Unique identifier' },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
    };

    const required: string[] = ['id'];

    for (const field of contentType.fields) {
      properties[field.name] = {
        type: fieldTypeToJsonType(field.type),
        description: field.description,
      };

      if (field.required) {
        required.push(field.name);
      }
    }

    return {
      type: 'object',
      properties,
      required,
    };
  }

  /**
   * Convert field type to JSON Schema type
   */
  function fieldTypeToJsonType(fieldType: string): string {
    const typeMap: Record<string, string> = {
      string: 'string',
      text: 'string',
      richtext: 'string',
      number: 'number',
      integer: 'integer',
      boolean: 'boolean',
      date: 'string',
      datetime: 'string',
      array: 'array',
      object: 'object',
      reference: 'string',
      media: 'string',
      json: 'object',
    };

    return typeMap[fieldType.toLowerCase()] || 'string';
  }

  /**
   * Get tool category from name
   */
  function getToolCategory(toolName: string): string {
    const prefix = toolName.split('_')[0];
    const categories: Record<string, string> = {
      vault: 'Vault',
      sql: 'SQL',
      mongodb: 'MongoDB',
      vectors: 'Vectors',
      backup: 'Backup',
      docs: 'Documentation',
      content: 'Content',
      media: 'Media',
      auth: 'Authentication',
    };

    return categories[prefix] || 'General';
  }

  /**
   * Generate example inputs for a tool
   */
  function generateToolExamples(
    toolName: string,
    parameters: ToolDocumentation['parameters']
  ) {
    const example: Record<string, unknown> = {};

    for (const param of parameters) {
      if (param.required) {
        example[param.name] = param.example ?? param.default ?? getDefaultValue(param.type);
      }
    }

    return [
      {
        name: 'Basic usage',
        input: example,
        description: `Basic example for ${toolName}`,
      },
    ];
  }

  /**
   * Get default value for a type
   */
  function getDefaultValue(type: string): unknown {
    switch (type) {
      case 'string':
        return 'example';
      case 'number':
        return 0;
      case 'boolean':
        return true;
      case 'array':
        return [];
      case 'object':
        return {};
      default:
        return null;
    }
  }

  /**
   * Get tools list only
   */
  async function getTools(includeExamples = false): Promise<ToolDocumentation[]> {
    return introspectTools(includeExamples);
  }

  /**
   * Get content types only
   */
  async function getContentTypes(): Promise<ContentTypeDocumentation[]> {
    return introspectContentTypes();
  }

  /**
   * Clear documentation cache
   */
  function clearCache(): void {
    cachedDocs = null;
    cacheTimestamp = 0;
    logger.debug('Documentation cache cleared');
  }

  return {
    generate,
    getTools,
    getContentTypes,
    clearCache,
  };
}

export type DocGenerator = ReturnType<typeof createDocGenerator>;
