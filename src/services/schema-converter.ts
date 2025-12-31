/**
 * Schema Converter Service
 * Converts Zod schemas to JSON Schema format
 */

import type { z } from 'zod';
import type { JsonSchema, JsonSchemaProperty, ParameterDoc } from '../types.js';

// Type for internal Zod definition
interface ZodDef {
  typeName?: string;
  shape?: () => Record<string, z.ZodType>;
  type?: z.ZodType;
  innerType?: z.ZodType;
  left?: z.ZodType;
  right?: z.ZodType;
  values?: string[];
  value?: unknown;
  options?: z.ZodType[];
  items?: z.ZodType[];
  valueType?: z.ZodType;
  checks?: Array<{ kind: string; value?: unknown }>;
  defaultValue?: () => unknown;
  description?: string;
  schema?: z.ZodType;
  getter?: () => z.ZodType;
}

/**
 * Convert a Zod schema to JSON Schema format
 */
export function zodToJsonSchema(schema: z.ZodType, includeExamples = false): JsonSchema {
  const result = convertZodType(schema, includeExamples);
  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    ...result,
  };
}

/**
 * Extract parameter documentation from a Zod object schema
 */
export function extractParameters(schema: z.ZodType, includeExamples = false): ParameterDoc[] {
  const params: ParameterDoc[] = [];
  const def = getZodDef(schema);

  // Handle ZodObject
  if (def?.typeName === 'ZodObject') {
    const shape = def.shape?.() || {};
    const requiredKeys = new Set<string>();

    // Collect required keys
    for (const [key, value] of Object.entries(shape)) {
      const fieldDef = getZodDef(value);
      if (fieldDef?.typeName !== 'ZodOptional' && fieldDef?.typeName !== 'ZodDefault') {
        requiredKeys.add(key);
      }
    }

    // Build parameter docs
    for (const [key, value] of Object.entries(shape)) {
      const zodType = value;
      const fieldDef = getZodDef(zodType);
      const description = fieldDef?.description;
      const typeInfo = getTypeInfo(zodType);

      const param: ParameterDoc = {
        name: key,
        type: typeInfo.type,
        required: requiredKeys.has(key),
        description,
      };

      if (typeInfo.enum) {
        param.enum = typeInfo.enum;
      }

      if (typeInfo.default !== undefined) {
        param.default = typeInfo.default;
      }

      if (includeExamples && typeInfo.example !== undefined) {
        param.example = typeInfo.example;
      }

      params.push(param);
    }
  }

  return params;
}

/**
 * Convert a Zod type to JSON Schema property
 */
function convertZodType(schema: z.ZodType, includeExamples = false): JsonSchemaProperty {
  const def = getZodDef(schema);
  if (!def) {
    return { type: 'object' };
  }

  const description = def.description;
  const base: JsonSchemaProperty = {};

  if (description) {
    base.description = description;
  }

  switch (def.typeName) {
    case 'ZodString':
      return {
        ...base,
        type: 'string',
        ...getStringConstraints(def),
        ...(includeExamples ? { example: 'string' } : {}),
      };

    case 'ZodNumber':
      return {
        ...base,
        type: 'number',
        ...getNumberConstraints(def),
        ...(includeExamples ? { example: 0 } : {}),
      };

    case 'ZodBoolean':
      return {
        ...base,
        type: 'boolean',
        ...(includeExamples ? { example: true } : {}),
      };

    case 'ZodArray':
      return {
        ...base,
        type: 'array',
        items: def.type ? convertZodType(def.type, includeExamples) : { type: 'object' },
      };

    case 'ZodObject': {
      const shape = def.shape?.() || {};
      const properties: Record<string, JsonSchemaProperty> = {};
      const required: string[] = [];

      for (const [key, value] of Object.entries(shape)) {
        properties[key] = convertZodType(value, includeExamples);
        const fieldDef = getZodDef(value);
        if (fieldDef?.typeName !== 'ZodOptional' && fieldDef?.typeName !== 'ZodDefault') {
          required.push(key);
        }
      }

      return {
        ...base,
        type: 'object',
        properties,
        ...(required.length > 0 ? { required } : {}),
      };
    }

    case 'ZodEnum':
      return {
        ...base,
        type: 'string',
        enum: def.values,
      };

    case 'ZodNativeEnum': {
      const nativeValues = def.values as unknown;
      const enumVals = nativeValues && typeof nativeValues === 'object'
        ? Object.values(nativeValues as Record<string, string>)
        : [];
      return {
        ...base,
        type: 'string',
        enum: enumVals,
      };
    }

    case 'ZodLiteral':
      return {
        ...base,
        type: typeof def.value as string,
        enum: [String(def.value)],
      };

    case 'ZodOptional':
      return def.innerType
        ? { ...convertZodType(def.innerType, includeExamples), ...base }
        : base;

    case 'ZodNullable': {
      const inner = def.innerType ? convertZodType(def.innerType, includeExamples) : {};
      return {
        ...inner,
        ...base,
        nullable: true,
      };
    }

    case 'ZodDefault': {
      const inner = def.innerType ? convertZodType(def.innerType, includeExamples) : {};
      return {
        ...inner,
        ...base,
        default: def.defaultValue?.(),
      };
    }

    case 'ZodUnion': {
      const options = def.options || [];
      return {
        ...base,
        oneOf: options.map((opt) => convertZodType(opt, includeExamples)),
      };
    }

    case 'ZodIntersection': {
      const parts: JsonSchemaProperty[] = [];
      if (def.left) parts.push(convertZodType(def.left, includeExamples));
      if (def.right) parts.push(convertZodType(def.right, includeExamples));
      return {
        ...base,
        allOf: parts,
      };
    }

    case 'ZodRecord':
      return {
        ...base,
        type: 'object',
        additionalProperties: def.valueType
          ? convertZodType(def.valueType, includeExamples)
          : { type: 'string' },
      };

    case 'ZodTuple': {
      const items = (def.items || []).map((item) => convertZodType(item, includeExamples));
      return {
        ...base,
        type: 'array',
        items: items[0] || { type: 'object' },
      };
    }

    case 'ZodDate':
      return {
        ...base,
        type: 'string',
        format: 'date-time',
        ...(includeExamples ? { example: new Date().toISOString() } : {}),
      };

    case 'ZodAny':
    case 'ZodUnknown':
      return base;

    case 'ZodVoid':
    case 'ZodUndefined':
    case 'ZodNull':
      return {
        ...base,
        type: 'null',
      };

    case 'ZodEffects':
      // Transform/refine - use inner schema
      return def.schema ? convertZodType(def.schema, includeExamples) : base;

    case 'ZodLazy':
      // Lazy - evaluate and convert
      return def.getter ? convertZodType(def.getter(), includeExamples) : { type: 'object' };

    default:
      return { ...base, type: 'object' };
  }
}

/**
 * Get the internal definition from a Zod type
 */
function getZodDef(schema: z.ZodType): ZodDef | undefined {
  // Access internal Zod structure
  const anySchema = schema as unknown as { _def?: ZodDef };
  return anySchema._def;
}

/**
 * Get type info from a Zod type
 */
function getTypeInfo(schema: z.ZodType): {
  type: string;
  enum?: string[];
  default?: unknown;
  example?: unknown;
} {
  const def = getZodDef(schema);
  if (!def) {
    return { type: 'unknown' };
  }

  switch (def.typeName) {
    case 'ZodString':
      return { type: 'string', example: 'string' };

    case 'ZodNumber':
      return { type: 'number', example: 0 };

    case 'ZodBoolean':
      return { type: 'boolean', example: true };

    case 'ZodArray':
      return { type: 'array' };

    case 'ZodObject':
      return { type: 'object' };

    case 'ZodEnum':
      return { type: 'string', enum: def.values };

    case 'ZodOptional':
      return def.innerType ? getTypeInfo(def.innerType) : { type: 'unknown' };

    case 'ZodDefault': {
      const inner = def.innerType ? getTypeInfo(def.innerType) : { type: 'unknown' };
      return { ...inner, default: def.defaultValue?.() };
    }

    case 'ZodNullable': {
      const inner = def.innerType ? getTypeInfo(def.innerType) : { type: 'unknown' };
      return { ...inner, type: `${inner.type} | null` };
    }

    case 'ZodRecord':
      return { type: 'Record<string, string>' };

    case 'ZodDate':
      return { type: 'Date', example: new Date().toISOString() };

    default:
      return { type: String(def.typeName || 'unknown').replace('Zod', '').toLowerCase() };
  }
}

/**
 * Get string constraints from a Zod string definition
 */
function getStringConstraints(def: ZodDef): JsonSchemaProperty {
  const constraints: JsonSchemaProperty = {};
  const checks = def.checks;

  if (checks) {
    for (const check of checks) {
      switch (check.kind) {
        case 'min':
          constraints.minLength = check.value as number;
          break;
        case 'max':
          constraints.maxLength = check.value as number;
          break;
        case 'email':
          constraints.format = 'email';
          break;
        case 'url':
          constraints.format = 'uri';
          break;
        case 'uuid':
          constraints.format = 'uuid';
          break;
        case 'regex':
          constraints.pattern = String(check.value);
          break;
      }
    }
  }

  return constraints;
}

/**
 * Get number constraints from a Zod number definition
 */
function getNumberConstraints(def: ZodDef): JsonSchemaProperty {
  const constraints: JsonSchemaProperty = {};
  const checks = def.checks;

  if (checks) {
    for (const check of checks) {
      switch (check.kind) {
        case 'min':
          constraints.minimum = check.value as number;
          break;
        case 'max':
          constraints.maximum = check.value as number;
          break;
        case 'int':
          constraints.type = 'integer';
          break;
      }
    }
  }

  return constraints;
}

/**
 * Generate example value for a JSON Schema property
 */
export function generateExample(schema: JsonSchemaProperty): unknown {
  if (schema.example !== undefined) {
    return schema.example;
  }

  if (schema.default !== undefined) {
    return schema.default;
  }

  if (schema.enum && schema.enum.length > 0) {
    return schema.enum[0];
  }

  switch (schema.type) {
    case 'string':
      if (schema.format === 'email') return 'user@example.com';
      if (schema.format === 'uri') return 'https://example.com';
      if (schema.format === 'uuid') return '123e4567-e89b-12d3-a456-426614174000';
      if (schema.format === 'date-time') return new Date().toISOString();
      return 'string';

    case 'number':
    case 'integer':
      return schema.minimum ?? 0;

    case 'boolean':
      return true;

    case 'array':
      if (schema.items) {
        return [generateExample(schema.items)];
      }
      return [];

    case 'object':
      if (schema.properties) {
        const obj: Record<string, unknown> = {};
        for (const [key, prop] of Object.entries(schema.properties)) {
          obj[key] = generateExample(prop);
        }
        return obj;
      }
      return {};

    case 'null':
      return null;

    default:
      return null;
  }
}
