/**
 * Embeddings generation using Transformers.js
 * Runs in Web Workers to avoid blocking the main thread
 */

// Type definitions for Transformers.js
interface Pipeline {
  (
    task: string,
    model: string,
    options?: PipelineOptions,
  ): Promise<PipelineInstance>;
}

interface PipelineOptions {
  quantized?: boolean;
  device?: "cpu" | "webgpu" | "webgl";
}

interface PipelineInstance {
  (input: string, options?: InferenceOptions): Promise<InferenceOutput>;
}

interface InferenceOptions {
  pooling?: "mean" | "cls";
  normalize?: boolean;
}

interface InferenceOutput {
  data: Float32Array;
  dims: number[];
}

declare const pipeline: Pipeline;

/**
 * Embedding generation configuration
 */
export interface EmbeddingsConfig {
  /** Model name (default: 'Xenova/all-MiniLM-L6-v2') */
  model?: string;
  /** Quantized model (default: true) */
  quantized?: boolean;
  /** Device to run on (default: 'webgpu' if available, else 'cpu') */
  device?: "cpu" | "webgpu";
}

export interface GenerateResult {
  embedding: number[];
  dimensions: number;
  model: string;
}

/**
 * Chunk text for embedding
 */
export function chunkText(
  text: string,
  chunkSize: number = 512,
  overlap: number = 50,
): string[] {
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  let start = 0;

  while (start < words.length) {
    const end = Math.min(start + chunkSize, words.length);
    chunks.push(words.slice(start, end).join(" "));
    start = end - overlap;
  }

  return chunks;
}

/**
 * Generate embedding for a single text
 */
export async function generateEmbedding(
  text: string,
  config: EmbeddingsConfig = {},
): Promise<GenerateResult> {
  const { model = "Xenova/all-MiniLM-L6-v2", quantized = true } = config;

  // Import pipeline dynamically to avoid SSR issues
  const { pipeline } = await import("@xenova/transformers");

  // Create feature extraction pipeline
  const extractor = await pipeline("feature-extraction", model, {
    quantized,
  });

  // Generate embedding
  const output = await extractor(text, {
    pooling: "mean",
    normalize: true,
  });

  // Convert to regular array
  const embedding = Array.from(output.data as Float32Array);

  return {
    embedding,
    dimensions: embedding.length,
    model,
  };
}

/**
 * Generate embeddings for multiple texts (batch processing)
 */
export async function generateEmbeddings(
  texts: string[],
  config: EmbeddingsConfig = {},
): Promise<GenerateResult[]> {
  const results: GenerateResult[] = [];

  for (const text of texts) {
    const result = await generateEmbedding(text, config);
    results.push(result);
  }

  return results;
}

/**
 * Calculate cosine similarity between two embeddings
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error("Embeddings must have the same dimensions");
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Find nearest neighbors using cosine similarity
 */
export function findNearestNeighbors(
  queryEmbedding: number[],
  embeddings: Array<{ id: string; embedding: number[] }>,
  topK: number = 5,
): Array<{ id: string; score: number }> {
  const similarities = embeddings.map((item) => ({
    id: item.id,
    score: cosineSimilarity(queryEmbedding, item.embedding),
  }));

  // Sort by similarity (descending) and take top K
  return similarities.sort((a, b) => b.score - a.score).slice(0, topK);
}

/**
 * Embedding worker message types
 */
export type EmbeddingWorkerMessage =
  | { type: "init"; config: EmbeddingsConfig }
  | { type: "generate"; text: string; id: string }
  | { type: "generateBatch"; texts: string[] }
  | { type: "ready" }
  | { type: "done"; id: string; embedding: number[] }
  | {
      type: "doneBatch";
      embeddings: Array<{ id: string; embedding: number[] }>;
    }
  | { type: "error"; message: string };

/**
 * Check if Web Workers are supported
 */
export function isWorkerSupported(): boolean {
  return typeof Worker !== "undefined";
}

/**
 * Get optimal device for Transformers.js
 */
export function getOptimalDevice(): "cpu" | "webgpu" {
  // Check for WebGPU support
  if (typeof navigator !== "undefined" && navigator.gpu) {
    return "webgpu";
  }
  return "cpu";
}
