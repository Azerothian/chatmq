/**
 * Client for Docling document parsing service
 * Converts PDF, Word, PowerPoint, and other documents to Markdown
 */

export interface DoclingConfig {
  baseUrl: string;
  timeout: number;
}

export interface DoclingConvertRequest {
  sources: Array<{
    kind: "http" | "base64";
    url?: string;
    data?: string;
    filename?: string;
    mime_type?: string;
  }>;
  options?: {
    from_formats?: string[];
    to_formats?: string[];
    image_export_mode?: "placeholder" | "embedded" | "referenced";
    table_mode?: "fast" | "accurate";
    abort_on_error?: boolean;
    return_as_file?: boolean;
  };
}

export interface DoclingDocument {
  md_content?: string;
  json_content?: unknown;
  file_content?: string;
  filename?: string;
  status?: string;
  errors?: string[];
}

export interface DoclingConvertResponse {
  results: DoclingDocument[];
  status: string;
  errors?: string[];
}

/**
 * Docling client for document parsing
 */
export class DoclingClient {
  private config: DoclingConfig;

  constructor(config: Partial<DoclingConfig> = {}) {
    this.config = {
      baseUrl: config.baseUrl || process.env.DOCLING_URL || "http://localhost:5001",
      timeout: config.timeout || 120000, // 2 minutes for large documents
    };
  }

  /**
   * Check if Docling service is available
   */
  async isAvailable(): Promise<boolean> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(`${this.config.baseUrl}/health`, {
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Convert a document from URL
   */
  async convertFromUrl(url: string): Promise<string> {
    const request: DoclingConvertRequest = {
      sources: [{ kind: "http", url }],
      options: {
        to_formats: ["md"],
      },
    };

    return this.convert(request);
  }

  /**
   * Convert a document from base64-encoded data
   */
  async convertFromBase64(
    data: string,
    filename: string,
    mimeType?: string
  ): Promise<string> {
    const request: DoclingConvertRequest = {
      sources: [
        {
          kind: "base64",
          data,
          filename,
          mime_type: mimeType,
        },
      ],
      options: {
        to_formats: ["md"],
      },
    };

    return this.convert(request);
  }

  /**
   * Convert document(s) using Docling API
   */
  private async convert(request: DoclingConvertRequest): Promise<string> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const response = await fetch(`${this.config.baseUrl}/v1/convert/source`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(request),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Docling conversion failed: ${response.status} ${response.statusText} - ${errorText}`
        );
      }

      const result = (await response.json()) as DoclingConvertResponse;

      if (result.errors && result.errors.length > 0) {
        throw new Error(`Docling conversion errors: ${result.errors.join(", ")}`);
      }

      if (!result.results || result.results.length === 0) {
        throw new Error("Docling returned no results");
      }

      const doc = result.results[0];
      if (!doc) {
        throw new Error("Docling returned empty document");
      }

      if (doc.errors && doc.errors.length > 0) {
        throw new Error(`Document conversion errors: ${doc.errors.join(", ")}`);
      }

      // Return markdown content
      if (doc.md_content) {
        return doc.md_content;
      }

      // Fallback to file content if available
      if (doc.file_content) {
        return doc.file_content;
      }

      throw new Error("Docling did not return markdown content");
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof Error && error.name === "AbortError") {
        throw new Error(`Docling conversion timed out after ${this.config.timeout}ms`);
      }

      throw error;
    }
  }
}

/**
 * MIME types supported by Docling
 */
export const DOCLING_SUPPORTED_MIMES = [
  // Documents
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // .docx
  "application/vnd.openxmlformats-officedocument.presentationml.presentation", // .pptx
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
  "application/msword", // .doc (legacy)
  "application/vnd.ms-powerpoint", // .ppt (legacy)
  "application/vnd.ms-excel", // .xls (legacy)
  // Images (for OCR)
  "image/png",
  "image/jpeg",
  "image/tiff",
  "image/bmp",
  // HTML
  "text/html",
];

/**
 * Check if a MIME type is supported by Docling
 */
export function isDoclingSupported(mimeType: string): boolean {
  return DOCLING_SUPPORTED_MIMES.includes(mimeType);
}

/**
 * Get file extension from MIME type
 */
export function getExtensionFromMime(mimeType: string): string {
  const mimeToExt: Record<string, string> = {
    "application/pdf": "pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
    "application/msword": "doc",
    "application/vnd.ms-powerpoint": "ppt",
    "application/vnd.ms-excel": "xls",
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/tiff": "tiff",
    "image/bmp": "bmp",
    "text/html": "html",
  };

  return mimeToExt[mimeType] || "bin";
}
