import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform, SafeAreaView,
} from 'react-native';
import { supabase } from './supabase';
import { useTheme } from './theme';

export default function AuthScreen() {
  const t = useTheme();
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || password.length < 6) {
      Alert.alert('Check your details', 'Enter an email and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) throw error;
        if (!data.session) {
          Alert.alert('Confirm your email', 'We sent you a link. Open it, then sign in.');
          setMode('signin');
        }
      }
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setBusy(false);
    }
  };

  const input = {
    backgroundColor: t.card, color: t.text, borderRadius: 12,
    padding: 14, fontSize: 16, marginBottom: 12,
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, justifyContent: 'center', padding: 24 }}
      >
        <Text style={{ fontSize: 32, fontWeight: '700', color: t.text }}>CloudBox</Text>
        <Text style={{ color: t.sub, marginBottom: 28, marginTop: 4 }}>
          Your files and photos, anywhere.
        </Text>
        <TextInput
          style={input} placeholder="Email" placeholderTextColor={t.sub}
          autoCapitalize="none" keyboardType="email-address"
          value={email} onChangeText={setEmail}
        />
        <TextInput
          style={input} placeholder="Password" placeholderTextColor={t.sub}
          secureTextEntry value={password} onChangeText={setPassword}
        />
        <TouchableOpacity
          onPress={submit} disabled={busy}
          style={{ backgroundColor: t.accent, borderRadius: 12, padding: 15, alignItems: 'center' }}
        >
          {busy
            ? <ActivityIndicator color={t.onAccent} />
            : <Text style={{ color: t.onAccent, fontWeight: '600', fontSize: 16 }}>
                {mode === 'signin' ? 'Sign in' : 'Create account'}
              </Text>}
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setMode(mode === 'signin' ? 'signup' : 'signin')} style={{ marginTop: 18 }}>
          <Text style={{ color: t.accent, textAlign: 'center' }}>
            {mode === 'signin' ? 'New here? Create an account' : 'Have an account? Sign in'}
          </Text>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
