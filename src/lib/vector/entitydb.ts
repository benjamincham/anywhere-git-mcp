/**
 * Vector storage using EntityDB
 * Provides semantic search capabilities for documentation
 */

import EntityDB from "@babycommando/entity-db";

export interface DocumentChunk {
  id: string;
  content: string;
  filePath: string;
  embedding: number[];
  metadata: {
    repoId: string;
    commitOid: string;
    lastModified: number;
    chunkIndex: number;
  };
}

export interface SearchResult {
  id: string;
  content: string;
  filePath: string;
  score: number;
  metadata: DocumentChunk["metadata"];
}

export interface VectorStoreOptions {
  /** Collection name for documents (default: 'document-chunks') */
  collectionName?: string;
}

export class VectorStore {
  private db: EntityDB;
  private collectionName: string;

  constructor(options: VectorStoreOptions = {}) {
    this.collectionName = options.collectionName || "document-chunks";
    this.db = new EntityDB();
  }

  /**
   * Get or create the document chunks collection
   */
  private async getCollection() {
    return this.db.createCollection<DocumentChunk>(this.collectionName);
  }

  /**
   * Upsert document chunks with embeddings
   */
  async upsert(chunks: DocumentChunk[]): Promise<void> {
    const collection = await this.getCollection();

    // Batch upsert for performance
    const batchSize = 100;
    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize);
      await collection.upsert(batch);
    }
  }

  /**
   * Find chunks by ID
   */
  async getByIds(ids: string[]): Promise<DocumentChunk[]> {
    const collection = await this.getCollection();
    return collection.find({
      where: {
        id: { $in: ids },
      },
    }) as Promise<DocumentChunk[]>;
  }

  /**
   * Find all chunks for a repository
   */
  async getByRepoId(repoId: string): Promise<DocumentChunk[]> {
    const collection = await this.getCollection();
    return collection.find({
      where: {
        "metadata.repoId": { $eq: repoId },
      },
    }) as Promise<DocumentChunk[]>;
  }

  /**
   * Delete all chunks for a repository
   */
  async deleteByRepoId(repoId: string): Promise<void> {
    const collection = await this.getCollection();
    const chunks = await this.getByRepoId(repoId);

    for (const chunk of chunks) {
      await collection.delete(chunk.id);
    }
  }

  /**
   * Delete all chunks for a specific file
   */
  async deleteByFilePath(repoId: string, filePath: string): Promise<void> {
    const collection = await this.getCollection();
    const chunks = (await collection.find({
      where: {
        "metadata.repoId": { $eq: repoId },
        filePath: { $eq: filePath },
      },
    })) as Promise<DocumentChunk[]>;

    for (const chunk of chunks) {
      await collection.delete(chunk.id);
    }
  }

  /**
   * Get chunks for a specific commit
   */
  async getByCommit(
    repoId: string,
    commitOid: string,
  ): Promise<DocumentChunk[]> {
    const collection = await this.getCollection();
    return collection.find({
      where: {
        "metadata.repoId": { $eq: repoId },
        "metadata.commitOid": { $eq: commitOid },
      },
    }) as Promise<DocumentChunk[]>;
  }

  /**
   * Check if a repository has been indexed
   */
  async isIndexed(repoId: string, commitOid: string): Promise<boolean> {
    const chunks = await this.getByCommit(repoId, commitOid);
    return chunks.length > 0;
  }

  /**
   * Clear all data
   */
  async clear(): Promise<void> {
    const collection = await this.getCollection();
    const allChunks = (await collection.find({})) as DocumentChunk[];

    for (const chunk of allChunks) {
      await collection.delete(chunk.id);
    }
  }

  /**
   * Get statistics about stored data
   */
  async getStats(): Promise<{
    totalChunks: number;
    repos: string[];
  }> {
    const collection = await this.getCollection();
    const allChunks = (await collection.find({})) as DocumentChunk[];

    const repos = new Set<string>();
    for (const chunk of allChunks) {
      repos.add(chunk.metadata.repoId);
    }

    return {
      totalChunks: allChunks.length,
      repos: Array.from(repos),
    };
  }
}

// Export singleton instance
export const vectorStore = new VectorStore();
