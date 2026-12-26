import React, { forwardRef, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  useWindowDimensions,
  type TextInputProps,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Colors, Shadows, Gradients } from '../../constants/colors';
import GoogleSignInButton from '../../components/GoogleSignInButton';
import { ENABLE_APPLE_LOGIN, ENABLE_GOOGLE_LOGIN } from '../../config/google';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INPUT_BG = '#E8F1FB';

type FieldProps = {
  inputKey: string;
  label: string;
  icon: keyof typeof Feather.glyphMap;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  editable?: boolean;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address';
  autoCapitalize?: 'none' | 'words';
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  spellCheck?: boolean;
  returnKeyType?: 'next' | 'done';
  submitBehavior?: TextInputProps['submitBehavior'];
  onSubmitEditing?: () => void;
  trailing?: React.ReactNode;
};

const FormField = forwardRef<TextInput, FieldProps>(function FormField(
  {
    inputKey,
    label,
    icon,
    value,
    onChangeText,
    placeholder,
    editable = true,
    secureTextEntry,
    keyboardType = 'default',
    autoCapitalize = 'none',
    autoComplete,
    textContentType,
    spellCheck = false,
    returnKeyType = 'next',
    submitBehavior,
    onSubmitEditing,
    trailing,
  },
  ref,
) {
  return (
    <View style={styles.fieldBlock}>
      <View style={styles.labelRow}>
        <View style={styles.labelLeft}>
          <Feather name={icon} size={15} color={Colors.primary} />
          <Text style={styles.label}>{label}</Text>
        </View>
        {trailing}
      </View>
      <TextInput
        key={inputKey}
        ref={ref}
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor={Colors.textLight}
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        spellCheck={spellCheck}
        autoComplete={autoComplete}
        textContentType={textContentType}
        returnKeyType={returnKeyType}
        submitBehavior={submitBehavior}
        onSubmitEditing={onSubmitEditing}
        accessibilityLabel={label}
        underlineColorAndroid="transparent"
        selectionColor={Colors.primary}
      />
    </View>
  );
});

export default function RegisterScreen() {
  const { width } = useWindowDimensions();
  const nameRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const router = useRouter();
  const { register, loginWithGoogle } = useAuth();
  const { t } = useLanguage();

  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();

  const blurInputs = () => {
    nameRef.current?.blur();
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
      router.replace('/(tabs)/account');
    }
  };

  const handleGoogle = async (idToken: string) => {
    setError('');
    await loginWithGoogle(idToken);
    goAfterAuth();
  };

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password) {
      setError(t('auth.fillAllFields'));
      return;
    }
    if (name.trim().length < 2) {
      setError(t('auth.nameMin'));
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      setError(t('auth.invalidEmail'));
      return;
    }
    if (password.length < 6) {
      setError(t('auth.passwordMin'));
      return;
    }
    blurInputs();
    Keyboard.dismiss();
    setLoading(true);
    setError('');
    try {
      const res = await register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      Alert.alert(
        t('auth.welcomeTitle'),
        t('auth.accountCreated', { name: res.name }),
        [{ text: t('common.continue'), onPress: () => (returnTo ? goAfterAuth() : router.replace('/(tabs)/account')) }],
      );
    } catch (err: any) {
      const message = err?.message || t('auth.registrationFailed');
      if (message.toLowerCase().includes('already exists')) {
        setError(t('auth.emailExists'));
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel={t('common.goBack')}
          >
            <Ionicons name="arrow-back" size={22} color={Colors.white} />
          </TouchableOpacity>

          <View style={styles.hero}>
            <Image
              source={require('../../assets/images/logo.png')}
              style={[styles.logo, { width: Math.min(width * 0.42, 210) }]}
              contentFit="contain"
            />
            <Text style={styles.heroTitle}>{t('auth.joinTitle')}</Text>
            <Text style={styles.heroSubtitle}>{t('auth.joinSubtitle')}</Text>
          </View>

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

            <FormField
              ref={nameRef}
              inputKey="register-name-input"
              label={t('auth.nameLabel')}
              icon="user"
              value={name}
              onChangeText={setName}
              placeholder={t('auth.namePlaceholder')}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => emailRef.current?.focus()}
              editable={!loading}
            />

            <FormField
              ref={emailRef}
              inputKey="register-email-input"
              label={t('auth.emailLabel')}
              icon="mail"
              value={email}
              onChangeText={setEmail}
              placeholder={t('auth.emailPlaceholder')}
              keyboardType="email-address"
              autoComplete="email"
              textContentType="emailAddress"
              spellCheck={false}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
              editable={!loading}
            />

            <FormField
              ref={passwordRef}
              inputKey="register-password-input"
              label={t('auth.passwordLabel')}
              icon="lock"
              value={password}
              onChangeText={setPassword}
              placeholder={t('auth.passwordPlaceholder')}
              secureTextEntry={!showPassword}
              autoComplete="new-password"
              textContentType="newPassword"
              spellCheck={false}
              returnKeyType="done"
              onSubmitEditing={handleRegister}
              editable={!loading}
              trailing={
                <TouchableOpacity
                  onPress={() => setShowPassword((prev) => !prev)}
                  disabled={loading}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? t('auth.hide') : t('auth.show')}
                >
                  <Text style={styles.showHide}>{showPassword ? t('auth.hide') : t('auth.show')}</Text>
                </TouchableOpacity>
              }
            />

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleRegister}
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
                  <Text style={styles.buttonText}>{t('auth.joinTitle')}</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
            </View>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>{t('auth.hasAccount')}</Text>
            <TouchableOpacity
              onPress={() => {
                blurInputs();
                if (returnTo) {
                  router.replace({ pathname: '/(auth)/login', params: { returnTo } });
                } else {
                  router.push('/(auth)/login');
                }
              }}
            >
              <Text style={styles.footerLink}>{t('auth.logIn')}</Text>
            </TouchableOpacity>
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
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 28,
  },
  backButton: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
    alignSelf: 'flex-start',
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
    marginBottom: 6,
  },
  heroSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
  },
  formCard: {
    flex: 1,
    backgroundColor: Colors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 20,
    minHeight: 420,
    ...Shadows.large,
  },
  formInner: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    borderRadius: 12,
    padding: 12,
    marginBottom: 18,
    gap: 8,
  },
  errorText: {
    color: Colors.error,
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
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
    backgroundColor: Colors.border,
  },
  dividerText: {
    fontSize: 13,
    color: Colors.textLight,
    fontWeight: '500',
  },
  fieldBlock: {
    marginBottom: 18,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  labelLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0.3,
  },
  showHide: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  input: {
    height: 52,
    backgroundColor: INPUT_BG,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 0,
    fontSize: 16,
    color: Colors.text,
    textAlignVertical: 'center',
  },
  button: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 10,
    ...Shadows.small,
  },
  gradientButton: {
    height: 54,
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
    letterSpacing: 0.4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.white,
    paddingTop: 20,
    paddingBottom: 8,
  },
  footerText: {
    color: Colors.textLight,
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