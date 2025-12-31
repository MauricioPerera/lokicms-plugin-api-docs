/**
 * TypeScript Generator Service
 * Generates TypeScript interfaces from API documentation
 */

import type {
  ApiDocumentation,
  ToolDocumentation,
  ContentTypeDocumentation,
  JsonSchemaProperty,
  TypeScriptInterface,
  TypeScriptOutput,
} from '../types.js';

/**
 * Generate TypeScript code from API documentation
 */
export function generateTypeScript(
  docs: ApiDocumentation,
  options: {
    includeTools?: boolean;
    includeContentTypes?: boolean;
    includeComments?: boolean;
    exportFormat?: 'named' | 'default';
  } = {}
): TypeScriptOutput {
  const {
    includeTools = true,
    includeContentTypes = true,
    includeComments = true,
    exportFormat = 'named',
  } = options;

  const interfaces: TypeScriptInterface[] = [];
  const types: TypeScriptOutput['types'] = [];
  const lines: string[] = [];

  // Header comment
  if (includeComments) {
    lines.push('/**');
    lines.push(` * ${docs.info.title}`);
    lines.push(' * ');
    lines.push(` * Version: ${docs.info.version}`);
    lines.push(` * Generated: ${docs.info.generatedAt}`);
    lines.push(' * ');
    lines.push(' * This file is auto-generated. Do not edit manually.');
    lines.push(' */');
    lines.push('');
  }

  // Generate tool input interfaces
  if (includeTools && docs.tools.length > 0) {
    if (includeComments) {
      lines.push('// =============================================================================');
      lines.push('// MCP Tool Input Types');
      lines.push('// =============================================================================');
      lines.push('');
    }

    for (const tool of docs.tools) {
      const interfaceDef = generateToolInterface(tool, includeComments);
      interfaces.push(interfaceDef);
      lines.push(formatInterface(interfaceDef, exportFormat, includeComments));
      lines.push('');
    }
  }

  // Generate content type interfaces
  if (includeContentTypes && docs.contentTypes.length > 0) {
    if (includeComments) {
      lines.push('// =============================================================================');
      lines.push('// Content Type Interfaces');
      lines.push('// =============================================================================');
      lines.push('');
    }

    for (const contentType of docs.contentTypes) {
      const interfaceDef = generateContentTypeInterface(contentType, includeComments);
      interfaces.push(interfaceDef);
      lines.push(formatInterface(interfaceDef, exportFormat, includeComments));
      lines.push('');
    }
  }

  // Generate union types for tool names
  if (includeTools && docs.tools.length > 0) {
    const toolNamesType = {
      name: 'McpToolName',
      definition: docs.tools.map((t) => `'${t.name}'`).join(' | '),
      description: 'All available MCP tool names',
    };
    types.push(toolNamesType);

    if (includeComments) {
      lines.push('/**');
      lines.push(' * All available MCP tool names');
      lines.push(' */');
    }
    lines.push(`export type ${toolNamesType.name} = ${toolNamesType.definition};`);
    lines.push('');
  }

  // Generate union types for content type slugs
  if (includeContentTypes && docs.contentTypes.length > 0) {
    const slugsType = {
      name: 'ContentTypeSlug',
      definition: docs.contentTypes.map((t) => `'${t.slug}'`).join(' | '),
      description: 'All available content type slugs',
    };
    types.push(slugsType);

    if (includeComments) {
      lines.push('/**');
      lines.push(' * All available content type slugs');
      lines.push(' */');
    }
    lines.push(`export type ${slugsType.name} = ${slugsType.definition};`);
    lines.push('');
  }

  // Generate tool input mapping type
  if (includeTools && docs.tools.length > 0) {
    lines.push('/**');
    lines.push(' * Map of tool names to their input types');
    lines.push(' */');
    lines.push('export interface McpToolInputMap {');
    for (const tool of docs.tools) {
      const interfaceName = pascalCase(tool.name) + 'Input';
      lines.push(`  ${tool.name}: ${interfaceName};`);
    }
    lines.push('}');
    lines.push('');
  }

  return {
    interfaces,
    types,
    code: lines.join('\n'),
  };
}

/**
 * Generate TypeScript interface from tool documentation
 */
function generateToolInterface(
  tool: ToolDocumentation,
  includeComments = true
): TypeScriptInterface {
  const name = pascalCase(tool.name) + 'Input';
  const properties = tool.parameters.map((param) => ({
    name: param.name,
    type: getTypeScriptType(param.type, param.enum),
    optional: !param.required,
    description: param.description,
  }));

  return {
    name,
    properties,
    description: includeComments ? tool.description : undefined,
  };
}

/**
 * Generate TypeScript interface from content type
 */
function generateContentTypeInterface(
  contentType: ContentTypeDocumentation,
  includeComments = true
): TypeScriptInterface {
  const name = pascalCase(contentType.name);
  const properties: TypeScriptInterface['properties'] = [
    { name: 'id', type: 'string', optional: false, description: 'Unique identifier' },
    { name: 'createdAt', type: 'Date | string', optional: false, description: 'Creation timestamp' },
    { name: 'updatedAt', type: 'Date | string', optional: false, description: 'Last update timestamp' },
  ];

  for (const field of contentType.fields) {
    properties.push({
      name: field.name,
      type: getFieldTypeScriptType(field.type),
      optional: !field.required,
      description: field.description,
    });
  }

  return {
    name,
    properties,
    description: includeComments ? contentType.description : undefined,
  };
}

/**
 * Format interface as TypeScript code
 */
function formatInterface(
  interfaceDef: TypeScriptInterface,
  exportFormat: 'named' | 'default',
  includeComments = true
): string {
  const lines: string[] = [];

  if (includeComments && interfaceDef.description) {
    lines.push('/**');
    lines.push(` * ${interfaceDef.description}`);
    lines.push(' */');
  }

  const exportKeyword = exportFormat === 'named' ? 'export ' : '';
  lines.push(`${exportKeyword}interface ${interfaceDef.name} {`);

  for (const prop of interfaceDef.properties) {
    if (includeComments && prop.description) {
      lines.push(`  /** ${prop.description} */`);
    }
    const optionalMark = prop.optional ? '?' : '';
    lines.push(`  ${prop.name}${optionalMark}: ${prop.type};`);
  }

  lines.push('}');

  return lines.join('\n');
}

/**
 * Convert parameter type to TypeScript type
 */
function getTypeScriptType(type: string, enumValues?: string[]): string {
  if (enumValues && enumValues.length > 0) {
    return enumValues.map((v) => `'${v}'`).join(' | ');
  }

  // Handle compound types
  if (type.includes('|')) {
    return type;
  }

  const typeMap: Record<string, string> = {
    string: 'string',
    number: 'number',
    integer: 'number',
    boolean: 'boolean',
    array: 'unknown[]',
    object: 'Record<string, unknown>',
    date: 'Date | string',
    'Record<string, string>': 'Record<string, string>',
    unknown: 'unknown',
    any: 'unknown',
    null: 'null',
    undefined: 'undefined',
  };

  return typeMap[type.toLowerCase()] || 'unknown';
}

/**
 * Convert field type to TypeScript type
 */
function getFieldTypeScriptType(fieldType: string): string {
  const typeMap: Record<string, string> = {
    string: 'string',
    text: 'string',
    richtext: 'string',
    number: 'number',
    integer: 'number',
    boolean: 'boolean',
    date: 'Date | string',
    datetime: 'Date | string',
    array: 'unknown[]',
    object: 'Record<string, unknown>',
    reference: 'string',
    media: 'string',
    json: 'Record<string, unknown>',
  };

  return typeMap[fieldType.toLowerCase()] || 'unknown';
}

/**
 * Convert JSON Schema property to TypeScript type
 */
export function jsonSchemaToTypeScript(schema: JsonSchemaProperty): string {
  if (schema.enum) {
    return schema.enum.map((v) => (typeof v === 'string' ? `'${v}'` : String(v))).join(' | ');
  }

  if (schema.oneOf) {
    return schema.oneOf.map((s) => jsonSchemaToTypeScript(s)).join(' | ');
  }

  if (schema.anyOf) {
    return schema.anyOf.map((s) => jsonSchemaToTypeScript(s)).join(' | ');
  }

  if (schema.allOf) {
    return schema.allOf.map((s) => jsonSchemaToTypeScript(s)).join(' & ');
  }

  switch (schema.type) {
    case 'string':
      return 'string';
    case 'number':
    case 'integer':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'null':
      return 'null';
    case 'array':
      if (schema.items) {
        return `${jsonSchemaToTypeScript(schema.items)}[]`;
      }
      return 'unknown[]';
    case 'object':
      if (schema.properties) {
        const props = Object.entries(schema.properties)
          .map(([key, prop]) => {
            const optional = !schema.required?.includes(key) ? '?' : '';
            return `${key}${optional}: ${jsonSchemaToTypeScript(prop)}`;
          })
          .join('; ');
        return `{ ${props} }`;
      }
      return 'Record<string, unknown>';
    default:
      return 'unknown';
  }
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
 * Generate TypeScript interfaces for tools only
 */
export function generateToolTypes(
  tools: ToolDocumentation[],
  includeComments = true
): string {
  const output = generateTypeScript(
    {
      info: { title: '', version: '', description: '', generatedAt: '' },
      tools,
      contentTypes: [],
    },
    { includeTools: true, includeContentTypes: false, includeComments }
  );
  return output.code;
}

/**
 * Generate TypeScript interfaces for content types only
 */
export function generateContentTypeTypes(
  contentTypes: ContentTypeDocumentation[],
  includeComments = true
): string {
  const output = generateTypeScript(
    {
      info: { title: '', version: '', description: '', generatedAt: '' },
      tools: [],
      contentTypes,
    },
    { includeTools: false, includeContentTypes: true, includeComments }
  );
  return output.code;
}
