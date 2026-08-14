import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  S3Client
} from "@aws-sdk/client-s3";
import { config } from "@/modules/shared";

/**
 * Creates the media bucket and opens it for reading.
 *
 * Product images are public by nature — they are on a shop window — so serving
 * them through signed URLs would buy nothing and cost a round trip per image.
 * Writing stays credentialed.
 */
export async function ensureMediaBucket(): Promise<void> {
  const bucket = config().S3_BUCKET;
  const client = new S3Client({
    region: config().S3_REGION,
    endpoint: config().S3_ENDPOINT,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config().S3_ACCESS_KEY,
      secretAccessKey: config().S3_SECRET_KEY
    }
  });

  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
    return;
  } catch {
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
  }

  await client.send(
    new PutBucketPolicyCommand({
      Bucket: bucket,
      Policy: JSON.stringify({
        Version: "2012-10-17",
        Statement: [
          {
            Effect: "Allow",
            Principal: { AWS: ["*"] },
            Action: ["s3:GetObject"],
            Resource: [`arn:aws:s3:::${bucket}/*`]
          }
        ]
      })
    })
  );
}

if (process.argv[1]?.includes("ensure-bucket")) {
  void ensureMediaBucket().then(() => {
    console.log(`[media] bucket ${config().S3_BUCKET} ready`);
    process.exit(0);
  });
}
