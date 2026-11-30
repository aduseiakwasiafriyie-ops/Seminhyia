import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View, Text, FlatList, Image, TouchableOpacity, TextInput, Modal, Alert, Share,
  ActivityIndicator, RefreshControl, Dimensions, Pressable,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import {
  listFiles, uploadAsset, signedUrls, shareLink, downloadAndOpen, setFavorite,
  moveToTrash, restoreFromTrash, deleteForever, formatSize,
} from './api';
import { useTheme } from './theme';

const COLS = 3;
const GAP = 4;
const TILE = (Dimensions.get('window').width - GAP * (COLS + 1)) / COLS;

const QUERY = {
  files: {},
  gallery: { imagesOnly: true },
  starred: { favoritesOnly: true },
  trash: { trashed: true },
};
const EMPTY = {
  files: 'No files yet. Tap Upload to add some.',
  gallery: 'No photos yet. Tap Add photos.',
  starred: 'Nothing starred yet.',
  trash: 'Trash is empty.',
};

// mode: 'files' | 'gallery' | 'starred' | 'trash'
export default function Browser({ mode }) {
  const t = useTheme();
  const [items, setItems] = useState([]);
  const [urls, setUrls] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState('');
  const [active, setActive] = useState(null); // item whose action sheet is open
  const [viewer, setViewer] = useState(null); // image url shown full screen

  const load = useCallback(async () => {
    try {
      const rows = await listFiles(QUERY[mode]);
      setItems(rows);
      setUrls(await signedUrls(rows.filter((r) => r.is_image).map((r) => r.path)));
    } catch (e) {
      Alert.alert('Could not load', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [mode]);

  useEffect(() => { setLoading(true); load(); }, [load]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? items.filter((i) => i.name.toLowerCase().includes(q)) : items;
  }, [items, search]);

  const upload = async (assets) => {
    setUploading(true);
    try {
      for (const a of assets) await uploadAsset(a);
      await load();
    } catch (e) {
      Alert.alert('Upload failed', e.message);
    } finally {
      setUploading(false);
    }
  };

  const pickFiles = async () => {
    const res = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
    if (res.canceled) return;
    upload(res.assets.map((a) => ({ uri: a.uri, name: a.name, mimeType: a.mimeType, size: a.size })));
  };

  const pickPhotos = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 1,
    });
    if (res.canceled) return;
    upload(res.assets.map((a, i) => ({
      uri: a.uri,
      name: a.fileName || `photo_${Date.now()}_${i}.jpg`,
      mimeType: a.mimeType || 'image/jpeg',
      size: a.fileSize,
    })));
  };

  const run = async (fn) => {
    const item = active;
    setActive(null);
    try { await fn(item); await load(); } catch (e) { Alert.alert('Error', e.message); }
  };

  const sendLink = (seconds) => run(async (f) => {
    const url = await shareLink(f.path, seconds);
    await Share.share({ message: url });
  });

  const actions = !active ? [] : mode === 'trash'
    ? [
        { label: 'Restore', fn: () => run((f) => restoreFromTrash(f.id)) },
        {
          label: 'Delete forever', danger: true,
          fn: () => {
            const f = active;
            setActive(null);
            Alert.alert('Delete forever?', `${f.name} cannot be recovered.`, [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete', style: 'destructive',
                onPress: async () => { try { await deleteForever(f); await load(); } catch (e) { Alert.alert('Error', e.message); } } },
            ]);
          },
        },
      ]
    : [
        { label: 'Open / download', fn: () => run((f) => downloadAndOpen(f)) },
        { label: 'Share link (valid 1 day)', fn: () => sendLink(60 * 60 * 24) },
        { label: 'Share link (valid 7 days)', fn: () => sendLink(60 * 60 * 24 * 7) },
        { label: active.favorite ? 'Remove from starred' : 'Add to starred', fn: () => run((f) => setFavorite(f.id, !f.favorite)) },
        { label: 'Move to trash', danger: true, fn: () => run((f) => moveToTrash(f.id)) },
      ];

  const onPress = (item) => {
    if (item.is_image && urls[item.path] && mode !== 'trash') setViewer(urls[item.path]);
    else setActive(item);
  };

  const renderGrid = ({ item }) => (
    <Pressable
      onPress={() => onPress(item)}
      onLongPress={() => setActive(item)}
      style={{ width: TILE, height: TILE, margin: GAP / 2, backgroundColor: t.card }}
    >
      {urls[item.path] && <Image source={{ uri: urls[item.path] }} style={{ width: '100%', height: '100%' }} />}
      {item.favorite && <Text style={{ position: 'absolute', top: 4, right: 6, color: '#facc15', fontSize: 16 }}>★</Text>}
    </Pressable>
  );

  const renderRow = ({ item }) => (
    <TouchableOpacity
      onPress={() => (item.is_image && urls[item.path] && mode !== 'trash' ? setViewer(urls[item.path]) : setActive(item))}
      onLongPress={() => setActive(item)}
      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16 }}
    >
      <View style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: t.card, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {item.is_image && urls[item.path]
          ? <Image source={{ uri: urls[item.path] }} style={{ width: 44, height: 44 }} />
          : <Text style={{ color: t.sub, fontSize: 11, fontWeight: '600' }}>
              {(item.name.split('.').pop() || 'FILE').slice(0, 4).toUpperCase()}
            </Text>}
      </View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text numberOfLines={1} style={{ color: t.text, fontSize: 16 }}>{item.name}</Text>
        <Text style={{ color: t.sub, fontSize: 12, marginTop: 2 }}>
          {[formatSize(item.size), new Date(item.created_at).toLocaleDateString()].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {item.favorite && <Text style={{ color: '#facc15', fontSize: 18, marginRight: 8 }}>★</Text>}
      <TouchableOpacity onPress={() => setActive(item)} hitSlop={10}>
        <Text style={{ color: t.sub, fontSize: 22 }}>⋯</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const canUpload = mode === 'files' || mode === 'gallery';
  const grid = mode === 'gallery';

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {mode !== 'gallery' && (
        <TextInput
          value={search} onChangeText={setSearch} placeholder="Search by name"
          placeholderTextColor={t.sub}
          style={{ margin: 12, backgroundColor: t.card, color: t.text, borderRadius: 10, padding: 10, fontSize: 15 }}
        />
      )}
      {canUpload && (
        <TouchableOpacity
          onPress={grid ? pickPhotos : pickFiles} disabled={uploading}
          style={{ marginHorizontal: 12, marginBottom: 8, backgroundColor: t.accent, borderRadius: 10, padding: 12, alignItems: 'center', marginTop: grid ? 12 : 0 }}
        >
          {uploading
            ? <ActivityIndicator color={t.onAccent} />
            : <Text style={{ color: t.onAccent, fontWeight: '600' }}>{grid ? 'Add photos' : 'Upload files'}</Text>}
        </TouchableOpacity>
      )}

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={t.accent} />
      ) : (
        <FlatList
          key={grid ? 'grid' : 'list'}
          data={shown}
          keyExtractor={(i) => i.id}
          numColumns={grid ? COLS : 1}
          renderItem={grid ? renderGrid : renderRow}
          contentContainerStyle={grid ? { padding: GAP / 2 } : undefined}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={t.accent} />}
          ListEmptyComponent={<Text style={{ color: t.sub, textAlign: 'center', marginTop: 48 }}>{EMPTY[mode]}</Text>}
        />
      )}

      {/* Action sheet */}
      <Modal visible={!!active} transparent animationType="fade" onRequestClose={() => setActive(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'flex-end' }} onPress={() => setActive(null)}>
          <Pressable style={{ backgroundColor: t.bg, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingBottom: 28 }}>
            <Text numberOfLines={1} style={{ color: t.sub, padding: 16, paddingBottom: 6 }}>{active?.name}</Text>
            {actions.map((a) => (
              <TouchableOpacity key={a.label} onPress={a.fn} style={{ paddingVertical: 14, paddingHorizontal: 16 }}>
                <Text style={{ color: a.danger ? t.danger : t.text, fontSize: 16 }}>{a.label}</Text>
              </TouchableOpacity>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Full-screen image viewer */}
      <Modal visible={!!viewer} animationType="fade" onRequestClose={() => setViewer(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#000', justifyContent: 'center' }} onPress={() => setViewer(null)}>
          {viewer && <Image source={{ uri: viewer }} resizeMode="contain" style={{ width: '100%', height: '100%' }} />}
        </Pressable>
      </Modal>
    </View>
  );
}
