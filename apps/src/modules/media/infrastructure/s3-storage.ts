import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client
} from "@aws-sdk/client-s3";
import { config } from "@/modules/shared";
import type { MediaStorage } from "../domain/storage";

let client: S3Client | undefined;

function s3(): S3Client {
  client ??= new S3Client({
    region: config().S3_REGION,
    endpoint: config().S3_ENDPOINT,
    // MinIO addresses buckets by path, not by subdomain.
    forcePathStyle: true,
    credentials: {
      accessKeyId: config().S3_ACCESS_KEY,
      secretAccessKey: config().S3_SECRET_KEY
    }
  });
  return client;
}

/** MinIO locally, S3 in a deployment: the same API, a different endpoint. */
export function s3Storage(): MediaStorage {
  const Bucket = config().S3_BUCKET;

  return {
    async put(key, body, contentType) {
      await s3().send(
        new PutObjectCommand({
          Bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
          // Variants are immutable: a new upload gets a new key.
          CacheControl: "public, max-age=31536000, immutable"
        })
      );
    },

    async remove(key) {
      await s3().send(new DeleteObjectCommand({ Bucket, Key: key }));
    },

    async has(key) {
      try {
        await s3().send(new HeadObjectCommand({ Bucket, Key: key }));
        return true;
      } catch {
        return false;
      }
    }
  };
}
