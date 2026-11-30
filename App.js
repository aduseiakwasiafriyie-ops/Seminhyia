import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, SafeAreaView, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { supabase } from './src/supabase';
import { useTheme } from './src/theme';
import AuthScreen from './src/AuthScreen';
import Browser from './src/Browser';

const TABS = [
  { key: 'files', label: 'Files' },
  { key: 'gallery', label: 'Gallery' },
  { key: 'starred', label: 'Starred' },
  { key: 'trash', label: 'Trash' },
];

export default function App() {
  const t = useTheme();
  const [session, setSession] = useState(undefined); // undefined = still checking
  const [tab, setTab] = useState('files');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (session === undefined) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, justifyContent: 'center' }}>
        <ActivityIndicator color={t.accent} />
      </View>
    );
  }

  if (!session) {
    return (<><StatusBar style="auto" /><AuthScreen /></>);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style="auto" />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 }}>
        <Text style={{ fontSize: 24, fontWeight: '700', color: t.text }}>CloudBox</Text>
        <TouchableOpacity onPress={() => supabase.auth.signOut()}>
          <Text style={{ color: t.accent }}>Sign out</Text>
        </TouchableOpacity>
      </View>

      <View style={{ flex: 1 }}>
        {/* key forces a fresh load whenever the tab changes */}
        <Browser key={tab} mode={tab} />
      </View>

      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: t.border, backgroundColor: t.bg }}>
        {TABS.map((x) => (
          <TouchableOpacity key={x.key} onPress={() => setTab(x.key)} style={{ flex: 1, alignItems: 'center', paddingVertical: 14 }}>
            <Text style={{ color: tab === x.key ? t.accent : t.sub, fontWeight: tab === x.key ? '700' : '500' }}>
              {x.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}
