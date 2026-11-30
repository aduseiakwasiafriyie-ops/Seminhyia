import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { decode } from 'base64-arraybuffer';
import { supabase } from './supabase';
import { BUCKET } from './config';

const safeName = (name) => name.replace(/[^\w.\-]+/g, '_');

export async function listFiles({ trashed = false, favoritesOnly = false, imagesOnly = false } = {}) {
  let q = supabase.from('files').select('*').order('created_at', { ascending: false });
  q = trashed ? q.not('deleted_at', 'is', null) : q.is('deleted_at', null);
  if (favoritesOnly) q = q.eq('favorite', true);
  if (imagesOnly) q = q.eq('is_image', true);
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

export async function uploadAsset({ uri, name, mimeType, size }) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const path = `${user.id}/${Date.now()}_${safeName(name)}`;

  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const { error: upErr } = await supabase.storage
    .from(BUCKET)
    .upload(path, decode(base64), { contentType: mimeType || 'application/octet-stream' });
  if (upErr) throw upErr;

  const { error: dbErr } = await supabase.from('files').insert({
    name,
    path,
    mime_type: mimeType || null,
    size: size || null,
    is_image: !!mimeType && mimeType.startsWith('image/'),
  });
  if (dbErr) {
    await supabase.storage.from(BUCKET).remove([path]); // roll back orphaned upload
    throw dbErr;
  }
}

export async function signedUrls(paths, expiresIn = 3600) {
  if (!paths.length) return {};
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, expiresIn);
  if (error) throw error;
  return Object.fromEntries(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
}

export async function shareLink(path, expiresInSeconds) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, expiresInSeconds);
  if (error) throw error;
  return data.signedUrl;
}

export async function downloadAndOpen(file) {
  const url = await shareLink(file.path, 300);
  const dest = FileSystem.cacheDirectory + safeName(file.name);
  const res = await FileSystem.downloadAsync(url, dest);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(res.uri, { mimeType: file.mime_type || undefined });
  }
}

export async function setFavorite(id, favorite) {
  const { error } = await supabase.from('files').update({ favorite }).eq('id', id);
  if (error) throw error;
}

export async function moveToTrash(id) {
  const { error } = await supabase.from('files').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

export async function restoreFromTrash(id) {
  const { error } = await supabase.from('files').update({ deleted_at: null }).eq('id', id);
  if (error) throw error;
}

export async function deleteForever(file) {
  const { error: stErr } = await supabase.storage.from(BUCKET).remove([file.path]);
  if (stErr) throw stErr;
  const { error } = await supabase.from('files').delete().eq('id', file.id);
  if (error) throw error;
}

export function formatSize(bytes) {
  if (!bytes) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
}
