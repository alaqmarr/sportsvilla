import { PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getDynamicS3Client } from "./r2-config";

export async function uploadTempQRToR2(buffer: Buffer, key: string): Promise<string> {
  const { client, config } = await getDynamicS3Client();
  if (!config.hasFullCredentials || !config.isConnectedFlag) {
    console.warn("R2 storage not configured or disconnected, skipping QR upload.");
    return "";
  }

  const publicDomain = config.publicUrl || "https://assets.sportsvilla.co.in";

  await client.send(
    new PutObjectCommand({
      Bucket: config.bucketName,
      Key: key,
      Body: buffer,
      ContentType: "image/png",
      CacheControl: "max-age=86400",
    })
  );

  return `${publicDomain}/${key}`;
}

export async function deleteTempQRFromR2(key: string): Promise<void> {
  const { client, config } = await getDynamicS3Client();
  if (!config.hasFullCredentials) return;

  try {
    await client.send(
      new DeleteObjectCommand({
        Bucket: config.bucketName,
        Key: key,
      })
    );
    console.log(`[R2] Deleted temp QR: ${key}`);
  } catch (error) {
    console.error(`[R2] Failed to delete temp QR ${key}:`, error);
  }
}

export { getDynamicS3Client };
