import { google } from "googleapis";
import { Readable } from "stream";
import type { StorageService } from "./storage.interface.js";

function getAuthClient() {
  const json = process.env["GOOGLE_SERVICE_ACCOUNT_JSON"];
  if (!json) {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON environment variable is not set");
  }

  let credentials: object;
  try {
    credentials = JSON.parse(json) as object;
  } catch {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON");
  }

  return new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/drive"],
  });
}

function getDriveClient() {
  return google.drive({ version: "v3", auth: getAuthClient() });
}

function getRootFolderId(): string {
  const id = process.env["GOOGLE_DRIVE_ROOT_FOLDER_ID"];
  if (!id) {
    throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID environment variable is not set");
  }
  return id;
}

async function findOrCreateFolder(name: string, parentId: string): Promise<string> {
  const drive = getDriveClient();

  // Escape single quotes in folder names
  const safeName = name.replace(/'/g, "\\'");
  const query = [
    `name = '${safeName}'`,
    `mimeType = 'application/vnd.google-apps.folder'`,
    `'${parentId}' in parents`,
    `trashed = false`,
  ].join(" and ");

  const { data } = await drive.files.list({
    q: query,
    fields: "files(id)",
    spaces: "drive",
    // Required for Shared Drive support
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });

  if (data.files && data.files.length > 0 && data.files[0]!.id) {
    return data.files[0].id!;
  }

  const { data: created } = await drive.files.create({
    requestBody: {
      name,
      mimeType: "application/vnd.google-apps.folder",
      parents: [parentId],
    },
    fields: "id",
    // Required for Shared Drive support
    supportsAllDrives: true,
  });

  if (!created.id) {
    throw new Error(`Failed to create folder: ${name}`);
  }

  return created.id;
}

async function ensureFolderPath(path: string[]): Promise<string> {
  let currentParentId = getRootFolderId();

  for (const segment of path) {
    currentParentId = await findOrCreateFolder(segment, currentParentId);
  }

  return currentParentId;
}

async function uploadFile(params: {
  fileBuffer: Buffer;
  fileName: string;
  mimeType: string;
  folderPath?: string[];
}): Promise<{ url: string; fileId: string }> {
  const { fileBuffer, fileName, mimeType, folderPath = [] } = params;
  const drive = getDriveClient();

  const folderId = await ensureFolderPath(folderPath);

  const { data } = await drive.files.create({
    requestBody: {
      name: fileName,
      parents: [folderId],
    },
    media: {
      mimeType,
      body: Readable.from(fileBuffer),
    },
    fields: "id",
    // Required for Shared Drive support
    supportsAllDrives: true,
  });

  if (!data.id) {
    throw new Error("File upload to Google Drive failed: no file ID returned");
  }

  const fileId = data.id;

  await drive.permissions.create({
    fileId,
    requestBody: {
      role: "reader",
      type: "anyone",
    },
    // Required for Shared Drive support
    supportsAllDrives: true,
  });

  return {
    fileId,
    url: `https://drive.google.com/uc?id=${fileId}`,
  };
}

async function createFolder(path: string[]): Promise<string> {
  return ensureFolderPath(path);
}

export const googleDriveStorage: StorageService = {
  uploadFile,
  createFolder,
};
