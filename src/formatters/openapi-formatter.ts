/**
 * OpenAPI Formatter
 * Outputs API documentation as OpenAPI 3.0 specification
 */

import type {
  ApiDocumentation,
  ToolDocumentation,
  ContentTypeDocumentation,
  EndpointDocumentation,
  OpenApiSpec,
  OpenApiPath,
  OpenApiOperation,
  JsonSchemaProperty,
} from '../types.js';

/**
 * Format documentation as OpenAPI 3.0 specification
 */
export function formatAsOpenApi(
  docs: ApiDocumentation,
  options: {
    baseUrl?: string;
    serverDescription?: string;
    outputFormat?: 'json' | 'yaml';
  } = {}
): string {
  const {
    baseUrl = 'http://localhost:3000',
    serverDescription = 'LokiCMS API Server',
    outputFormat = 'json',
  } = options;

  const spec = buildOpenApiSpec(docs, baseUrl, serverDescription);

  if (outputFormat === 'yaml') {
    return toYaml(spec);
  }

  return JSON.stringify(spec, null, 2);
}

/**
 * Build OpenAPI specification object
 */
function buildOpenApiSpec(
  docs: ApiDocumentation,
  baseUrl: string,
  serverDescription: string
): OpenApiSpec {
  const paths: Record<string, OpenApiPath> = {};
  const schemas: Record<string, JsonSchemaProperty> = {};
  const tags = new Set<string>();

  // Add tool endpoints
  for (const tool of docs.tools) {
    const path = `/mcp/${tool.name}`;
    const tag = getToolTag(tool.name);
    tags.add(tag);

    // Store input schema
    const schemaName = pascalCase(tool.name) + 'Input';
    schemas[schemaName] = tool.inputSchema;

    paths[path] = {
      post: createToolOperation(tool, schemaName, tag),
    };
  }

  // Add content type endpoints
  for (const contentType of docs.contentTypes) {
    const basePath = `/content/${contentType.slug}`;
    const schemaName = pascalCase(contentType.name);
    tags.add('Content');

    // Store content type schema
    schemas[schemaName] = buildContentTypeSchema(contentType);

    // List endpoint
    paths[basePath] = {
      get: createListOperation(contentType, schemaName),
      post: createCreateOperation(contentType, schemaName),
    };

    // Single item endpoints
    paths[`${basePath}/{id}`] = {
      get: createGetOperation(contentType, schemaName),
      put: createUpdateOperation(contentType, schemaName),
      delete: createDeleteOperation(contentType),
    };
  }

  // Add endpoint definitions if present
  if (docs.endpoints) {
    for (const endpoint of docs.endpoints) {
      if (!paths[endpoint.path]) {
        paths[endpoint.path] = {};
      }

      const method = endpoint.method.toLowerCase() as 'get' | 'post' | 'put' | 'delete' | 'patch';
      paths[endpoint.path][method] = createEndpointOperation(endpoint);

      if (endpoint.tags) {
        for (const tag of endpoint.tags) {
          tags.add(tag);
        }
      }
    }
  }

  return {
    openapi: '3.0.0',
    info: {
      title: docs.info.title,
      version: docs.info.version,
      description: docs.info.description,
    },
    servers: [
      {
        url: baseUrl,
        description: serverDescription,
      },
    ],
    paths,
    components: {
      schemas,
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    tags: Array.from(tags).map((name) => ({
      name,
      description: getTagDescription(name),
    })),
  };
}

/**
 * Create OpenAPI operation for a tool
 */
function createToolOperation(
  tool: ToolDocumentation,
  schemaName: string,
  tag: string
): OpenApiOperation {
  return {
    summary: tool.description,
    description: `Execute the ${tool.name} MCP tool`,
    operationId: tool.name,
    tags: [tag],
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: {
            $ref: `#/components/schemas/${schemaName}`,
          },
        },
      },
    },
    responses: {
      '200': {
        description: 'Successful response',
        content: {
          'application/json': {
            schema: {
              type: 'object',
            },
          },
        },
      },
      '400': {
        description: 'Invalid input',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                error: { type: 'string' },
              },
            },
          },
        },
      },
    },
  };
}

/**
 * Create list operation for content type
 */
function createListOperation(
  contentType: ContentTypeDocumentation,
  schemaName: string
): OpenApiOperation {
  return {
    summary: `List ${contentType.name} entries`,
    operationId: `list${schemaName}`,
    tags: ['Content'],
    parameters: [
      {
        name: 'limit',
        in: 'query',
        description: 'Maximum number of entries to return',
        schema: { type: 'integer', default: 20 },
      },
      {
        name: 'offset',
        in: 'query',
        description: 'Number of entries to skip',
        schema: { type: 'integer', default: 0 },
      },
    ],
    responses: {
      '200': {
        description: 'List of entries',
        content: {
          'application/json': {
            schema: {
              type: 'array',
              items: { $ref: `#/components/schemas/${schemaName}` },
            },
          },
        },
      },
    },
  };
}

/**
 * Create get operation for content type
 */
function createGetOperation(
  contentType: ContentTypeDocumentation,
  schemaName: string
): OpenApiOperation {
  return {
    summary: `Get ${contentType.name} by ID`,
    operationId: `get${schemaName}`,
    tags: ['Content'],
    parameters: [
      {
        name: 'id',
        in: 'path',
        required: true,
        description: 'Entry ID',
        schema: { type: 'string' },
      },
    ],
    responses: {
      '200': {
        description: 'Entry details',
        content: {
          'application/json': {
            schema: { $ref: `#/components/schemas/${schemaName}` },
          },
        },
      },
      '404': {
        description: 'Entry not found',
      },
    },
  };
}

/**
 * Create create operation for content type
 */
function createCreateOperation(
  contentType: ContentTypeDocumentation,
  schemaName: string
): OpenApiOperation {
  return {
    summary: `Create ${contentType.name}`,
    operationId: `create${schemaName}`,
    tags: ['Content'],
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: { $ref: `#/components/schemas/${schemaName}` },
        },
      },
    },
    responses: {
      '201': {
        description: 'Entry created',
        content: {
          'application/json': {
            schema: { $ref: `#/components/schemas/${schemaName}` },
          },
        },
      },
      '400': {
        description: 'Invalid input',
      },
    },
  };
}

/**
 * Create update operation for content type
 */
function createUpdateOperation(
  contentType: ContentTypeDocumentation,
  schemaName: string
): OpenApiOperation {
  return {
    summary: `Update ${contentType.name}`,
    operationId: `update${schemaName}`,
    tags: ['Content'],
    parameters: [
      {
        name: 'id',
        in: 'path',
        required: true,
        description: 'Entry ID',
        schema: { type: 'string' },
      },
    ],
    requestBody: {
      required: true,
      content: {
        'application/json': {
          schema: { $ref: `#/components/schemas/${schemaName}` },
        },
      },
    },
    responses: {
      '200': {
        description: 'Entry updated',
        content: {
          'application/json': {
            schema: { $ref: `#/components/schemas/${schemaName}` },
          },
        },
      },
      '404': {
        description: 'Entry not found',
      },
    },
  };
}

/**
 * Create delete operation for content type
 */
function createDeleteOperation(
  contentType: ContentTypeDocumentation
): OpenApiOperation {
  return {
    summary: `Delete ${contentType.name}`,
    operationId: `delete${pascalCase(contentType.name)}`,
    tags: ['Content'],
    parameters: [
      {
        name: 'id',
        in: 'path',
        required: true,
        description: 'Entry ID',
        schema: { type: 'string' },
      },
    ],
    responses: {
      '204': {
        description: 'Entry deleted',
      },
      '404': {
        description: 'Entry not found',
      },
    },
  };
}

/**
 * Create operation from endpoint documentation
 */
function createEndpointOperation(endpoint: EndpointDocumentation): OpenApiOperation {
  const operation: OpenApiOperation = {
    summary: endpoint.summary,
    description: endpoint.description,
    tags: endpoint.tags || ['General'],
    responses: {},
  };

  if (endpoint.parameters) {
    operation.parameters = endpoint.parameters.map((p) => ({
      name: p.name,
      in: p.name === 'id' ? 'path' : 'query',
      required: p.required,
      description: p.description,
      schema: { type: p.type },
    }));
  }

  if (endpoint.requestBody) {
    operation.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: endpoint.requestBody as JsonSchemaProperty,
        },
      },
    };
  }

  if (endpoint.responses) {
    for (const [code, response] of Object.entries(endpoint.responses)) {
      operation.responses[code] = {
        description: response.description,
        ...(response.schema
          ? {
              content: {
                'application/json': {
                  schema: response.schema,
                },
              },
            }
          : {}),
      };
    }
  } else {
    operation.responses['200'] = { description: 'Success' };
  }

  return operation;
}

/**
 * Build JSON Schema from content type
 */
function buildContentTypeSchema(contentType: ContentTypeDocumentation): JsonSchemaProperty {
  const properties: Record<string, JsonSchemaProperty> = {
    id: { type: 'string', description: 'Unique identifier' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  };

  const required = ['id'];

  for (const field of contentType.fields) {
    properties[field.name] = {
      type: fieldTypeToSchemaType(field.type),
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
function fieldTypeToSchemaType(fieldType: string): string {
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
 * Get tool category tag from name
 */
function getToolTag(toolName: string): string {
  const prefix = toolName.split('_')[0];
  const tags: Record<string, string> = {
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

  return tags[prefix] || 'General';
}

/**
 * Get tag description
 */
function getTagDescription(tag: string): string {
  const descriptions: Record<string, string> = {
    Vault: 'Secure credential storage and management',
    SQL: 'SQL database operations',
    MongoDB: 'MongoDB database operations',
    Vectors: 'Vector search and embeddings',
    Backup: 'Backup and restore operations',
    Documentation: 'API documentation generation',
    Content: 'Content management operations',
    Media: 'Media file operations',
    Authentication: 'Authentication and authorization',
    General: 'General operations',
  };

  return descriptions[tag] || `${tag} operations`;
}

/**
 * Convert string to PascalCase
 */
function pascalCase(str: string): string {
  return str
    .split(/[_-]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('');
}

/**
 * Simple YAML converter (basic implementation)
 */
function toYaml(obj: unknown, indent = 0): string {
  const spaces = '  '.repeat(indent);

  if (obj === null || obj === undefined) {
    return 'null';
  }

  if (typeof obj === 'string') {
    if (obj.includes('\n') || obj.includes(':') || obj.includes('#')) {
      return `"${obj.replace(/"/g, '\\"')}"`;
    }
    return obj;
  }

  if (typeof obj === 'number' || typeof obj === 'boolean') {
    return String(obj);
  }

  if (Array.isArray(obj)) {
    if (obj.length === 0) return '[]';
    return obj
      .map((item) => {
        const value = toYaml(item, indent + 1);
        if (typeof item === 'object' && item !== null) {
          return `${spaces}- ${value.trim().split('\n').join(`\n${spaces}  `)}`;
        }
        return `${spaces}- ${value}`;
      })
      .join('\n');
  }

  if (typeof obj === 'object') {
    const entries = Object.entries(obj as Record<string, unknown>);
    if (entries.length === 0) return '{}';

    return entries
      .map(([key, value]) => {
        if (value === undefined) return '';
        const yamlValue = toYaml(value, indent + 1);
        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
          return `${spaces}${key}:\n${yamlValue}`;
        }
        if (Array.isArray(value)) {
          return `${spaces}${key}:\n${yamlValue}`;
        }
        return `${spaces}${key}: ${yamlValue}`;
      })
      .filter(Boolean)
      .join('\n');
  }

  return String(obj);
}
