import { Ionicons } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { supabaseAuth } from "../lib/supabase";
import {
  createSessionFromUrl,
  getAuthRedirectUri,
  PRIMARY_SSO_PROVIDERS,
  sendEmailCode,
  signInWithProvider,
  verifyEmailCode,
  type SsoProvider,
  type SsoProviderOption,
} from "../services/auth";
import { colors } from "../theme";

export function AuthScreen({ onBack, onSuccess }: { onBack: () => void; onSuccess: () => void }) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const [busy, setBusy] = useState<SsoProvider | "email" | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeStep, setCodeStep] = useState(false);
  const incomingUrl = Linking.useURL();

  // Deep link /auth/callback → route dédiée. Ici uniquement si tokens sur /auth.
  useEffect(() => {
    if (!incomingUrl) return;
    if (incomingUrl.includes("/auth/callback")) return;
    if (!/[?&#](access_token|code)=/.test(incomingUrl)) return;
    let cancelled = false;
    setFinishing(true);
    void createSessionFromUrl(incomingUrl).then((result) => {
      if (cancelled) return;
      if (result.error) {
        setFinishing(false);
        Alert.alert("Connexion impossible", result.error);
      } else onSuccess();
    });
    return () => {
      cancelled = true;
    };
  }, [incomingUrl, onSuccess]);

  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidShow", () => {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    });
    return () => sub.remove();
  }, []);

  const connect = async (provider: SsoProvider) => {
    setBusy(provider);
    const result = await signInWithProvider(provider);
    if (result.error) {
      setBusy(null);
      Alert.alert("Connexion impossible", result.error);
      return;
    }
    const { data } = await supabaseAuth.auth.getSession();
    if (data.session) {
      // Garde un écran stable pendant le replace (évite flash AuthScreen / callback)
      setFinishing(true);
      setBusy(null);
      onSuccess();
      return;
    }
    setBusy(null);
  };

  const sendCode = async () => {
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      Alert.alert("E-mail invalide", "Entrez une adresse e-mail valide.");
      return;
    }
    setBusy("email");
    const result = await sendEmailCode(trimmed);
    setBusy(null);
    if (result.error) {
      Alert.alert("Envoi impossible", result.error);
      return;
    }
    setCode("");
    setCodeStep(true);
  };

  const confirmCode = async () => {
    const token = code.replace(/\D/g, "");
    if (token.length !== 6) {
      Alert.alert("Code incomplet", "Entrez les 6 chiffres reçus par e-mail.");
      return;
    }
    setBusy("email");
    const result = await verifyEmailCode(email.trim(), token);
    if (result.error) {
      setBusy(null);
      Alert.alert("Code refusé", result.error);
      return;
    }
    setFinishing(true);
    setBusy(null);
    onSuccess();
  };

  if (finishing) {
    return (
      <View style={[styles.root, styles.finishing, { paddingTop: insets.top }]}>
        <ActivityIndicator color={colors.goldAccent} size="large" />
        <Text style={styles.finishingText}>Connexion…</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
    >
      <Pressable hitSlop={12} onPress={onBack} style={styles.back}>
        <Ionicons color={colors.textMuted} name="close" size={22} />
      </Pressable>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.mark}>
            <Text style={styles.markGlyph}>◎</Text>
          </View>
          <Text style={styles.brand}>Connectéo</Text>
          <Text style={styles.headline}>Connexion</Text>
          <Text style={styles.sub}>
            {codeStep ? `Code envoyé à ${email.trim()}` : "Continuez avec votre compte préféré"}
          </Text>
        </View>

        {codeStep ? (
          <View style={styles.actions}>
            <TextInput
              autoFocus
              editable={!busy}
              keyboardType="number-pad"
              maxLength={6}
              onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              placeholderTextColor={colors.textMuted}
              style={styles.codeInput}
              textContentType="oneTimeCode"
              value={code}
            />
            <Pressable
              disabled={!!busy}
              onPress={() => void confirmCode()}
              style={({ pressed }) => [styles.emailBtn, pressed && styles.providerPressed, !!busy && styles.providerDisabled]}
            >
              <Text style={styles.emailBtnText}>{busy === "email" ? "Vérification…" : "Valider le code"}</Text>
            </Pressable>
            <Pressable disabled={!!busy} onPress={() => void sendCode()} style={styles.textBtn}>
              <Text style={styles.textBtnLabel}>Renvoyer le code</Text>
            </Pressable>
            <Pressable
              disabled={!!busy}
              onPress={() => {
                setCodeStep(false);
                setCode("");
              }}
              style={styles.textBtn}
            >
              <Text style={styles.textBtnLabel}>Modifier l'e-mail</Text>
            </Pressable>
          </View>
        ) : (
        <View style={styles.actions}>
          {PRIMARY_SSO_PROVIDERS.map((provider) => (
            <ProviderButton
              busy={busy === provider.id}
              disabled={!!busy}
              key={provider.id}
              onPress={() => void connect(provider.id)}
              provider={provider}
              variant="light"
            />
          ))}

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>ou</Text>
            <View style={styles.dividerLine} />
          </View>

          <TextInput
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            editable={!busy}
            keyboardType="email-address"
            onChangeText={setEmail}
            placeholder="Adresse e-mail"
            placeholderTextColor={colors.textMuted}
            style={styles.emailInput}
            textContentType="emailAddress"
            value={email}
          />
          <Pressable
            disabled={!!busy}
            onPress={() => void sendCode()}
            style={({ pressed }) => [styles.emailBtn, pressed && styles.providerPressed, !!busy && styles.providerDisabled]}
          >
            <Text style={styles.emailBtnText}>{busy === "email" ? "Envoi…" : "Recevoir un code"}</Text>
          </Pressable>
        </View>
        )}

        <Text style={styles.legal}>
          En continuant, vous acceptez les conditions d’utilisation de Connectéo.
        </Text>

        {__DEV__ ? (
          <Text selectable style={styles.devRedirect}>
            {getAuthRedirectUri()}
          </Text>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ProviderButton({
  provider,
  onPress,
  busy,
  disabled,
  variant,
}: {
  provider: SsoProviderOption;
  onPress: () => void;
  busy: boolean;
  disabled: boolean;
  variant: "light" | "dark";
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.providerBtn,
        variant === "light" && styles.providerLight,
        variant === "dark" && styles.providerDark,
        pressed && styles.providerPressed,
        disabled && !busy && styles.providerDisabled,
      ]}
    >
      <Ionicons
        color={variant === "light" ? "#111114" : "#fff"}
        name={provider.icon}
        size={18}
        style={styles.providerIcon}
      />
      <Text
        style={[
          styles.providerLabel,
          variant !== "light" && styles.providerLabelOnDark,
        ]}
      >
        {busy ? "Connexion…" : `Continuer avec ${provider.label}`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  finishing: {
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  finishingText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "600",
  },
  back: {
    alignSelf: "flex-end",
    marginRight: 16,
    marginTop: 8,
    padding: 8,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingBottom: 28,
  },
  hero: {
    alignItems: "center",
    marginBottom: 36,
  },
  mark: {
    alignItems: "center",
    backgroundColor: "rgba(231, 223, 201, 0.12)",
    borderRadius: 20,
    height: 64,
    justifyContent: "center",
    marginBottom: 18,
    width: 64,
  },
  markGlyph: {
    color: colors.gold,
    fontSize: 34,
    lineHeight: 38,
  },
  brand: {
    color: colors.goldAccent,
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 1.2,
    marginBottom: 10,
    textTransform: "uppercase",
  },
  headline: {
    color: "#fff",
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  sub: {
    color: colors.textMuted,
    fontSize: 15,
    marginTop: 8,
    textAlign: "center",
  },
  actions: {
    gap: 10,
    width: "100%",
  },
  providerBtn: {
    alignItems: "center",
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "center",
    minHeight: 50,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  providerLight: {
    backgroundColor: "#fff",
  },
  providerDark: {
    backgroundColor: "#000",
    borderColor: "rgba(255,255,255,0.18)",
    borderWidth: 1,
  },
  providerPressed: {
    opacity: 0.88,
  },
  providerDisabled: {
    opacity: 0.55,
  },
  providerIcon: {
    marginRight: 10,
  },
  providerLabel: {
    color: "#111114",
    fontSize: 15,
    fontWeight: "600",
  },
  providerLabelOnDark: {
    color: "#fff",
  },
  dividerRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    marginVertical: 6,
  },
  dividerLine: {
    backgroundColor: colors.border,
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  dividerText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "500",
  },
  emailInput: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.text,
    fontSize: 16,
    minHeight: 50,
    paddingHorizontal: 16,
  },
  codeInput: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.text,
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: 8,
    minHeight: 58,
    textAlign: "center",
  },
  emailBtn: {
    alignItems: "center",
    backgroundColor: colors.goldAccent,
    borderRadius: 12,
    justifyContent: "center",
    minHeight: 50,
    paddingHorizontal: 16,
  },
  emailBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  textBtn: {
    alignItems: "center",
    paddingVertical: 8,
  },
  textBtnLabel: {
    color: colors.goldAccent,
    fontSize: 14,
    fontWeight: "600",
  },
  legal: {
    color: "rgba(255,255,255,0.38)",
    fontSize: 11,
    lineHeight: 16,
    marginTop: 28,
    textAlign: "center",
  },
  devRedirect: {
    color: "rgba(214, 201, 143, 0.55)",
    fontSize: 10,
    marginTop: 14,
    textAlign: "center",
  },
});
