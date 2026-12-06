import { File as ExpoFile } from 'expo-file-system';
import { executeResilientSupabase } from './supabase';

export async function uploadProfileAvatar(
  userId: string,
  localUri: string,
  mimeType: string = 'image/jpeg',
): Promise<string> {
  return executeResilientSupabase(
    null,
    async (client) => {
      const ext = mimeType.includes('png') ? 'png' : 'jpg';
      const path = `${userId}/avatar_${Date.now()}.${ext}`;
      const file = new ExpoFile(localUri);
      const arrayBuffer = await file.arrayBuffer();

      const { error } = await client.storage
        .from('avatars')
        .upload(path, arrayBuffer, {
          contentType: mimeType,
          upsert: true,
        });
      if (error) throw error;

      const { data } = client.storage.from('avatars').getPublicUrl(path);
      return data.publicUrl;
    },
    `storage:avatar:${userId}`,
  );
}

export async function uploadWorkAttachment(
  workId: string,
  fileName: string,
  localUri: string,
  mimeType: string = 'image/jpeg',
): Promise<string> {
  return executeResilientSupabase(
    null,
    async (client) => {
      const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${workId}/${Date.now()}_${safeName}`;
      const file = new ExpoFile(localUri);
      const arrayBuffer = await file.arrayBuffer();

      const { error } = await client.storage
        .from('work-attachments')
        .upload(path, arrayBuffer, {
          contentType: mimeType,
          upsert: false,
        });
      if (error) throw error;

      const { data: signedData, error: signedError } = await client.storage
        .from('work-attachments')
        .createSignedUrl(path, 60 * 60 * 24 * 7);
      if (signedError || !signedData?.signedUrl) {
        throw signedError || new Error('Failed to create attachment URL.');
      }
      return signedData.signedUrl;
    },
    `storage:work:${workId}`,
  );
}
