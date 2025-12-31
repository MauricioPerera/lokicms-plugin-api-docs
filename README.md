# lokicms-plugin-api-docs

API documentation generator for LokiCMS with OpenAPI, Markdown, and TypeScript output support.

## Features

- **Runtime Introspection**: Automatically discovers registered MCP tools and content types
- **Multiple Output Formats**: JSON, Markdown, OpenAPI 3.0, TypeScript interfaces
- **Zod Schema Conversion**: Converts Zod schemas to JSON Schema for documentation
- **5 MCP Tools**: Full control via Model Context Protocol

## Installation

```bash
npm install lokicms-plugin-api-docs
```

## Usage

```typescript
import apiDocsPlugin from 'lokicms-plugin-api-docs';

const cms = createLokiCMS({
  plugins: [apiDocsPlugin],
  apiDocs: {
    title: 'My API',
    version: '1.0.0',
    description: 'API documentation for my LokiCMS project',
    baseUrl: 'http://localhost:3000',
    includeExamples: true,
  },
});
```

## MCP Tools

| Tool | Description |
|------|-------------|
| `docs_generate` | Generate complete API documentation in specified format |
| `docs_tools` | List all available MCP tools with their schemas |
| `docs_content_types` | Document all content types and their fields |
| `docs_export` | Export documentation to a file |
| `docs_endpoints` | Generate REST-like endpoint documentation |

### docs_generate

Generate complete API documentation.

```json
{
  "format": "openapi",
  "includeTools": true,
  "includeContentTypes": true,
  "includeExamples": true,
  "baseUrl": "https://api.example.com"
}
```

### docs_tools

List all available MCP tools.

```json
{
  "format": "markdown",
  "filter": "vault",
  "includeExamples": true
}
```

### docs_content_types

Document content types.

```json
{
  "format": "typescript",
  "filter": "product"
}
```

### docs_export

Export documentation to a file.

```json
{
  "format": "openapi",
  "outputPath": "./docs/api.json"
}
```

### docs_endpoints

Generate endpoint documentation.

```json
{
  "format": "markdown",
  "groupByTag": true
}
```

## Output Formats

### JSON

Raw structured JSON output with all documentation data.

### Markdown

Human-readable documentation with tables and formatting:

```markdown
# My API Documentation

## MCP Tools

### vault_create
Create a new credential

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `name` | string | Yes | Credential name |
...
```

### OpenAPI 3.0

Standard OpenAPI specification for use with Swagger UI, Postman, etc.

```json
{
  "openapi": "3.0.0",
  "info": {
    "title": "My API",
    "version": "1.0.0"
  },
  "paths": {
    "/mcp/vault_create": {
      "post": {
        "summary": "Create a new credential",
        ...
      }
    }
  }
}
```

### TypeScript

Generated TypeScript interfaces for type-safe frontend integration:

```typescript
/**
 * Create a new credential
 */
export interface VaultCreateInput {
  /** Credential name */
  name: string;
  /** Credential value */
  value: string;
  /** Project identifier */
  project: string;
  // ...
}
```

## Programmatic Usage

```typescript
import {
  getDocGenerator,
  formatAsOpenApi,
  generateTypeScript,
} from 'lokicms-plugin-api-docs';

// Get the documentation generator
const docGen = getDocGenerator();

// Generate documentation
const docs = await docGen.generate({
  includeTools: true,
  includeContentTypes: true,
  includeExamples: true,
});

// Format as OpenAPI
const openApiSpec = formatAsOpenApi(docs, {
  baseUrl: 'https://api.example.com',
});

// Generate TypeScript interfaces
const tsOutput = generateTypeScript(docs);
console.log(tsOutput.code);
```

## Configuration

```typescript
interface ApiDocsConfig {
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
```

## License

MIT
