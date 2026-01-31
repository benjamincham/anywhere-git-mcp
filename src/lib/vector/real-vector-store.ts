/**
 * Real Vector Database using EntityDB
 *
 * This module provides actual vector storage and search functionality
 * using EntityDB which stores vectors in IndexedDB.
 */

import EntityDB from "@babycommando/entity-db";

// Type definitions
export interface DocumentChunk {
  id: string;
  repoId: string;
  path: string;
  content: string;
  title?: string;
  embedding?: number[];
  metadata?: Record<string, string>;
}

export interface SearchResult {
  id: string;
  path: string;
  content: string;
  score: number;
  title?: string;
}

export interface VectorStoreOptions {
  repoId: string;
  storeName?: string;
  model?: string;
}

/**
 * Real VectorStore using EntityDB
 */
export class VectorStore {
  private db: EntityDB<DocumentChunk>;
  private repoId: string;
  private embeddingPipeline: any = null;
  private modelName: string;
  private initialized = false;

  constructor(options: VectorStoreOptions) {
    this.repoId = options.repoId;
    this.modelName = options.model || "Xenova/all-MiniLM-L6-v2";

    this.db = new EntityDB<DocumentChunk>({
      storeName: `docs-${options.repoId}`,
      persistence: "indexeddb",
    });
  }

  /**
   * Initialize the vector store and embedding pipeline
   */
  async init(): Promise<void> {
    if (this.initialized) return;

    // Initialize EntityDB
    await this.db.ready();

    // Initialize embedding pipeline lazily
    this.initialized = true;
  }

  /**
   * Get or create the embedding pipeline
   */
  private async getEmbeddingPipeline() {
    if (!this.embeddingPipeline) {
      const { pipeline } = await import("@xenova/transformers");
      this.embeddingPipeline = await pipeline("embeddings", this.modelName, {
        quantized: true,
      });
    }
    return this.embeddingPipeline;
  }

  /**
   * Generate embedding for text using Transformers.js
   */
  async embedText(text: string): Promise<number[]> {
    const extractor = await this.getEmbeddingPipeline();

    const output = await extractor(text, {
      pooling: "mean",
      normalize: true,
    });

    return Array.from(output.data);
  }

  /**
   * Add a document to the vector store
   */
  async addDocument(chunk: Omit<DocumentChunk, "embedding">): Promise<void> {
    await this.init();

    const embedding = await this.embedText(chunk.content);

    this.db.createEntity({
      id: chunk.id,
      repoId: chunk.repoId,
      path: chunk.path,
      content: chunk.content,
      title: chunk.title,
      embedding,
      metadata: chunk.metadata || {},
    });
  }

  /**
   * Add multiple documents in batch
   */
  async addDocuments(
    chunks: Omit<DocumentChunk, "embedding">[],
  ): Promise<void> {
    await this.init();

    const extractor = await this.getEmbeddingPipeline();

    for (const chunk of chunks) {
      const output = await extractor(chunk.content, {
        pooling: "mean",
        normalize: true,
      });

      this.db.createEntity({
        id: chunk.id,
        repoId: chunk.repoId,
        path: chunk.path,
        content: chunk.content,
        title: chunk.title,
        embedding: Array.from(output.data),
        metadata: chunk.metadata || {},
      });
    }
  }

  /**
   * Search for similar documents using vector similarity
   */
  async search(query: string, topK: number = 10): Promise<SearchResult[]> {
    await this.init();

    // Generate query embedding
    const queryEmbedding = await this.embedText(query);

    // Search using EntityDB's nearest functionality
    const results = this.db.nearest(topK, queryEmbedding);

    return results.map((result: any) => ({
      id: result.id,
      path: result.path,
      content: result.content,
      score: result._score || 0,
      title: result.title,
    }));
  }

  /**
   * Delete all documents for this repository
   */
  async clear(): Promise<void> {
    await this.init();
    this.db.clear();
  }

  /**
   * Delete a specific document
   */
  async deleteDocument(id: string): Promise<void> {
    await this.init();
    this.db.delete(id);
  }

  /**
   * Get document count
   */
  async count(): Promise<number> {
    await this.init();
    return this.db.all().length;
  }

  /**
   * Get all documents
   */
  async getAll(): Promise<DocumentChunk[]> {
    await this.init();
    return this.db.all();
  }

  /**
   * Get a specific document by ID
   */
  async getById(id: string): Promise<DocumentChunk | undefined> {
    await this.init();
    return this.db.get(id);
  }

  /**
   * Text-based search (fallback when embeddings not available)
   */
  async textSearch(query: string, topK: number = 10): Promise<SearchResult[]> {
    await this.init();

    const all = this.db.all();
    const queryLower = query.toLowerCase();

    const scored = all
      .filter(
        (doc) =>
          doc.content.toLowerCase().includes(queryLower) ||
          doc.path.toLowerCase().includes(queryLower),
      )
      .map((doc) => ({
        id: doc.id,
        path: doc.path,
        content: doc.content,
        score: 1,
        title: doc.title,
      }));

    return scored.slice(0, topK);
  }

  /**
   * Check if store has any documents
   */
  async isEmpty(): Promise<boolean> {
    return (await this.count()) === 0;
  }

  /**
   * Export store data (for backup/migration)
   */
  async export(): Promise<DocumentChunk[]> {
    return this.getAll();
  }

  /**
   * Import store data (from backup/migration)
   */
  async import(chunks: DocumentChunk[]): Promise<void> {
    await this.init();

    for (const chunk of chunks) {
      this.db.createEntity(chunk);
    }
  }
}

/**
 * Create a new VectorStore for a repository
 */
export async function createVectorStore(
  repoId: string,
  model?: string,
): Promise<VectorStore> {
  const store = new VectorStore({ repoId, model });
  await store.init();
  return store;
}

/**
 * Manager for multiple vector stores
 */
export class VectorStoreManager {
  private stores: Map<string, VectorStore> = new Map();
  private defaultModel: string;

  constructor(defaultModel: string = "Xenova/all-MiniLM-L6-v2") {
    this.defaultModel = defaultModel;
  }

  async getStore(repoId: string): Promise<VectorStore> {
    let store = this.stores.get(repoId);

    if (!store) {
      store = new VectorStore({ repoId, model: this.defaultModel });
      await store.init();
      this.stores.set(repoId, store);
    }

    return store;
  }

  async deleteStore(repoId: string): Promise<void> {
    const store = this.stores.get(repoId);
    if (store) {
      await store.clear();
      this.stores.delete(repoId);
    }
  }

  async clearAll(): Promise<void> {
    for (const store of this.stores.values()) {
      await store.clear();
    }
    this.stores.clear();
  }

  getModelName(): string {
    return this.defaultModel;
  }
}

// Export singleton manager
export const vectorStoreManager = new VectorStoreManager();
