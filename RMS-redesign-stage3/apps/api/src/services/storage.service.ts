import crypto from 'crypto';

export interface SignedUploadUrlResult {
  uploadUrl: string;
  publicUrl: string;
  expiresInSeconds: number;
}

export class StorageService {
  /**
   * Generates a signed upload URL or mock adapter URL for menu item images
   */
  public static async getSignedUploadUrl(
    fileName: string,
    _contentType: string = 'image/jpeg'
  ): Promise<SignedUploadUrlResult> {
    const ext = fileName.split('.').pop() || 'jpg';
    const uniqueKey = `menu/${crypto.randomBytes(16).toString('hex')}.${ext}`;

    // In local/dev environments, return a mock signed URL or CDN placeholder
    const mockStorageBase = process.env.STORAGE_PUBLIC_URL || 'https://storage.rms.dev';

    return {
      uploadUrl: `${mockStorageBase}/upload/${uniqueKey}?signature=${crypto.randomBytes(24).toString('hex')}`,
      publicUrl: `${mockStorageBase}/media/${uniqueKey}`,
      expiresInSeconds: 300,
    };
  }
}
