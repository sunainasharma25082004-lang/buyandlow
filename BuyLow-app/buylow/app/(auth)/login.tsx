import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Colors, Shadows, Gradients } from '../../constants/colors';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import GoogleSignInButton from '../../components/GoogleSignInButton';
import { ENABLE_APPLE_LOGIN, ENABLE_GOOGLE_LOGIN } from '../../config/google';

export default function LoginScreen() {
  const { width } = useWindowDimensions();
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const router = useRouter();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const { login, loginWithGoogle } = useAuth();
  const { t } = useLanguage();

  const blurInputs = () => {
    emailRef.current?.blur();
    passwordRef.current?.blur();
  };

  const handleBack = () => {
    blurInputs();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  const goAfterAuth = () => {
    blurInputs();
    if (returnTo) {
      router.replace(decodeURIComponent(returnTo) as any);
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError(t('auth.enterEmailPassword'));
      return;
    }
    blurInputs();
    setLoading(true);
    setError('');
    try {
      await login({ email: email.trim(), password });
      goAfterAuth();
    } catch (err: any) {
      setError(err.message || t('auth.invalidCredentials'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async (idToken: string) => {
    setError('');
    await loginWithGoogle(idToken);
    goAfterAuth();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {/* Header Bar */}
          <View style={styles.topBar}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBack}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t('common.goBack')}
            >
              <Ionicons name="arrow-back" size={22} color={Colors.white} />
            </TouchableOpacity>
          </View>

          {/* Hero Branding */}
          <View style={styles.hero}>
            <Image
              source={require('../../assets/images/logo.png')}
              style={[styles.logo, { width: Math.min(width * 0.44, 220) }]}
              contentFit="contain"
            />
            <Text style={styles.heroTitle}>{t('auth.welcomeBack')}</Text>
            <Text style={styles.heroSubtitle}>{t('auth.loginSubtitle')}</Text>
          </View>

          {/* White Form Card */}
          <View style={styles.formCard}>
            <View style={styles.formInner}>
            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={Colors.error} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {ENABLE_GOOGLE_LOGIN && <GoogleSignInButton onSuccess={handleGoogle} disabled={loading} />}

            {ENABLE_APPLE_LOGIN && Platform.OS === 'ios' && (
              <TouchableOpacity
                style={styles.appleButton}
                onPress={() => {
                  Alert.alert(
                    'Apple Sign-In',
                    'Sign in with Apple is supported. Please ensure your Apple Developer account is configured with Service ID in production.',
                  );
                }}
                activeOpacity={0.85}
              >
                <Ionicons name="logo-apple" size={20} color="#FFFFFF" />
                <Text style={styles.appleButtonText}>Continue with Apple</Text>
              </TouchableOpacity>
            )}

            {(ENABLE_GOOGLE_LOGIN || (ENABLE_APPLE_LOGIN && Platform.OS === 'ios')) && (
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>{t('auth.orUseEmail')}</Text>
                <View style={styles.dividerLine} />
              </View>
            )}

            <Text style={styles.label}>{t('auth.emailLabel')}</Text>
            <View style={[styles.inputContainer, emailFocused && styles.inputFocused]}>
              <Pressable
                style={styles.leadingIcon}
                onPress={() => emailRef.current?.focus()}
                hitSlop={8}
                accessible={false}
              >
                <Feather name="mail" size={18} color={emailFocused ? Colors.primary : '#94A3B8'} />
              </Pressable>
              <TextInput
                key="login-email-input"
                ref={emailRef}
                style={styles.input}
                placeholder={t('auth.emailPlaceholder')}
                placeholderTextColor={Colors.textLight}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => passwordRef.current?.focus()}
                onFocus={() => setEmailFocused(true)}
                onBlur={() => setEmailFocused(false)}
                editable={!loading}
                accessibilityLabel={t('auth.emailLabel')}
                selectionColor={Colors.primary}
                underlineColorAndroid="transparent"
              />
            </View>

            <Text style={styles.label}>{t('auth.passwordLabel')}</Text>
            <View style={[styles.inputContainer, passwordFocused && styles.inputFocused]}>
              <Pressable
                style={styles.leadingIcon}
                onPress={() => passwordRef.current?.focus()}
                hitSlop={8}
                accessible={false}
              >
                <Feather name="lock" size={18} color={passwordFocused ? Colors.primary : '#94A3B8'} />
              </Pressable>
              <TextInput
                key="login-password-input"
                ref={passwordRef}
                style={styles.input}
                placeholder={t('auth.passwordPlaceholder')}
                placeholderTextColor={Colors.textLight}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="done"
                onSubmitEditing={handleLogin}
                onFocus={() => setPasswordFocused(true)}
                onBlur={() => setPasswordFocused(false)}
                editable={!loading}
                accessibilityLabel={t('auth.passwordLabel')}
                selectionColor={Colors.primary}
                underlineColorAndroid="transparent"
              />
              <TouchableOpacity
                onPress={() => setShowPassword((prev) => !prev)}
                disabled={loading}
                style={styles.trailingIcon}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? t('auth.hide') : t('auth.show')}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color="#94A3B8"
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.88}
            >
              <LinearGradient
                colors={Gradients.primary}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.gradientButton}
              >
                {loading ? (
                  <ActivityIndicator color={Colors.white} />
                ) : (
                  <Text style={styles.buttonText}>{t('auth.logIn')}</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.footer}>
              <Text style={styles.footerText}>{t('auth.noAccount')} </Text>
              <TouchableOpacity
                onPress={() => {
                  blurInputs();
                  // With returnTo, replace so that after sign-up the user lands back on checkout cleanly.
                  if (returnTo) {
                    router.replace({ pathname: '/(auth)/register', params: { returnTo } });
                  } else {
                    router.push('/(auth)/register');
                  }
                }}
              >
                <Text style={styles.footerLink}>{t('common.signUp')}</Text>
              </TouchableOpacity>
            </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary,
  },
  keyboardView: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  topBar: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hero: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 28,
  },
  logo: {
    height: 52,
    marginBottom: 14,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: Colors.white,
    textAlign: 'center',
    marginBottom: 4,
  },
  heroSubtitle: {
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    lineHeight: 18,
  },
  formCard: {
    flex: 1,
    backgroundColor: Colors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 24,
    ...Shadows.large,
  },
  formInner: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    gap: 8,
  },
  errorText: {
    color: Colors.error,
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    marginBottom: 18,
    minHeight: 52,
    paddingLeft: 12,
    paddingRight: 10,
  },
  inputFocused: {
    borderColor: Colors.primary,
    backgroundColor: '#FFFFFF',
  },
  leadingIcon: {
    width: 28,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  trailingIcon: {
    width: 36,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    height: 52,
    fontSize: 15,
    color: Colors.text,
    paddingVertical: 0,
    paddingHorizontal: 4,
    textAlignVertical: 'center',
  },
  button: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 8,
    ...Shadows.small,
  },
  gradientButton: {
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 28,
    paddingBottom: 16,
  },
  footerText: {
    color: '#64748B',
    fontSize: 14,
  },
  footerLink: {
    color: Colors.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  appleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000000',
    borderRadius: 12,
    height: 54,
    marginTop: 8,
    gap: 10,
  },
  appleButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});