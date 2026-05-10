export interface StorageService {
  uploadFile(params: {
    fileBuffer: Buffer;
    fileName: string;
    mimeType: string;
    folderPath?: string[];
  }): Promise<{ url: string; fileId: string }>;

  createFolder(path: string[]): Promise<string>;
}
