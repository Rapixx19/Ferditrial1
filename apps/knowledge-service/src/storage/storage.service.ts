import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Minio from 'minio';

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private client: Minio.Client;
  private bucketName: string;
  private connected = false;

  constructor(private readonly configService: ConfigService) {
    this.bucketName = this.configService.get<string>('MINIO_BUCKET', 'knowledge-documents');

    this.client = new Minio.Client({
      endPoint: this.configService.get<string>('MINIO_ENDPOINT', 'localhost'),
      port: this.configService.get<number>('MINIO_PORT', 9000),
      useSSL: this.configService.get<boolean>('MINIO_USE_SSL', false),
      accessKey: this.configService.get<string>('MINIO_ACCESS_KEY', 'minioadmin'),
      secretKey: this.configService.get<string>('MINIO_SECRET_KEY', 'minioadmin'),
    });
  }

  async onModuleInit() {
    await this.ensureBucketExists();
  }

  private async ensureBucketExists(): Promise<void> {
    try {
      const exists = await this.client.bucketExists(this.bucketName);
      if (!exists) {
        await this.client.makeBucket(this.bucketName);
        this.logger.log(`Created bucket: ${this.bucketName}`);
      } else {
        this.logger.log(`Bucket exists: ${this.bucketName}`);
      }
      this.connected = true;
    } catch (error) {
      this.logger.warn(`MinIO not available - storage features disabled: ${error}`);
      this.connected = false;
      // Don't throw - allow service to start without MinIO for development
    }
  }

  isConnected(): boolean {
    return this.connected;
  }

  async checkConnection(): Promise<boolean> {
    try {
      return await this.client.bucketExists(this.bucketName);
    } catch {
      return false;
    }
  }

  async uploadFile(
    tenantId: string,
    fileName: string,
    buffer: Buffer,
    contentType: string,
  ): Promise<string> {
    const objectName = `${tenantId}/${Date.now()}-${fileName}`;

    await this.client.putObject(this.bucketName, objectName, buffer, buffer.length, {
      'Content-Type': contentType,
      'x-amz-meta-tenant-id': tenantId,
      'x-amz-meta-original-name': fileName,
    });

    this.logger.log(`Uploaded file: ${objectName}`);
    return objectName;
  }

  async getFile(objectName: string): Promise<Buffer> {
    const stream = await this.client.getObject(this.bucketName, objectName);
    const chunks: Buffer[] = [];

    return new Promise((resolve, reject) => {
      stream.on('data', (chunk: Buffer) => chunks.push(chunk));
      stream.on('end', () => resolve(Buffer.concat(chunks)));
      stream.on('error', reject);
    });
  }

  async deleteFile(objectName: string): Promise<void> {
    await this.client.removeObject(this.bucketName, objectName);
    this.logger.log(`Deleted file: ${objectName}`);
  }

  async getFileUrl(objectName: string, expirySeconds = 3600): Promise<string> {
    return await this.client.presignedGetObject(this.bucketName, objectName, expirySeconds);
  }

  async listFiles(tenantId: string): Promise<string[]> {
    const prefix = `${tenantId}/`;
    const objects: string[] = [];
    const stream = this.client.listObjects(this.bucketName, prefix, true);

    return new Promise((resolve, reject) => {
      stream.on('data', (obj) => {
        if (obj.name) {
          objects.push(obj.name);
        }
      });
      stream.on('end', () => resolve(objects));
      stream.on('error', reject);
    });
  }
}
